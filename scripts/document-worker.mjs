// Run only on a trusted worker. Never forward file contents to a scanning API.
import { spawn } from "node:child_process";
import { createClient } from "@supabase/supabase-js";
import {
  validObject,
  matchesFile,
  resultOfScan,
} from "../lib/governance/scan.mjs";

const mode = process.argv[2] ?? "--scan";
if (
  !["--scan", "--purge"].includes(mode) ||
  !process.env.SUPABASE_URL ||
  !process.env.SUPABASE_SERVICE_ROLE_KEY
) {
  throw new Error(
    "Provide worker-only Supabase settings and --scan or --purge.",
  );
}
const db = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  {
    auth: { autoRefreshToken: false, persistSession: false },
  },
);
const bucket = db.storage.from("client-documents");
const table = () => db.from("client_documents");
function scan(bytes) {
  return new Promise((resolve) => {
    // Do not pass database credentials to the scanner.
    const proc = spawn(
      "clamscan",
      [
        "--no-summary",
        "--alert-encrypted=yes",
        "--alert-exceeds-max=yes",
        "--fail-if-cvd-older-than=3",
        "-",
      ],
      {
        env: { PATH: process.env.PATH },
        timeout: 90000,
        killSignal: "SIGKILL",
      },
    );
    let stdout = "",
      stderr = "";
    proc.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    proc.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    proc.on("error", () => resolve("pending"));
    proc.stdin.on("error", () => resolve("pending"));
    proc.on("close", (code) => resolve(resultOfScan(code, stdout, stderr)));
    proc.stdin.end(bytes);
  });
}
async function handle(file) {
  if (!validObject(file)) throw new Error("Unexpected path");
  if (mode === "--purge") {
    const { error } = await bucket.remove([file.storage_path]);
    if (error) throw error;
    await table()
      .update({
        purged_at: new Date().toISOString(),
        file_name: "Removed document",
        description: null,
      })
      .eq("id", file.id)
      .eq("purging", true)
      .eq("held", false)
      .is("purged_at", null)
      .select("id")
      .single()
      .throwOnError();
    return "purged";
  }
  const { data, error } = await bucket.download(file.storage_path);
  if (error || !data || data.size > 10485760)
    throw new Error("Download failed");
  const bytes = Buffer.from(await data.arrayBuffer());
  const status = data.type.split(";")[0].trim().toLowerCase() === file.mime_type && matchesFile(bytes, file)
    ? await scan(bytes) : "blocked";
  if (status === "pending") throw new Error("Scanner unavailable");
  await table()
    .update({ scan_status: status, scanned_at: new Date().toISOString() })
    .eq("id", file.id)
    .eq("scan_status", "pending")
    .is("removed_at", null)
    .select("id")
    .single()
    .throwOnError();
  return status;
}

const counts = { clean: 0, blocked: 0, purged: 0, errors: 0 };
try {
  // Keyset pagination prevents one unreadable object from starving later files.
  let after;
  for (;;) {
    let query = table()
      .select("id,organization_id,storage_path,mime_type,size_bytes")
      .is("purged_at", null)
      .order("id")
      .limit(25);
    query =
      mode === "--purge"
        ? query
            .eq("purging", true)
            .eq("held", false)
            .not("removed_at", "is", null)
        : query.eq("scan_status", "pending").is("removed_at", null);
    if (after) query = query.gt("id", after);
    const { data } = await query.throwOnError();
    for (const file of data) {
      try {
        counts[await handle(file)]++;
      } catch {
        counts.errors++;
      }
      after = file.id;
    }
    if (data.length < 25) break;
  }
} catch {
  counts.errors++;
}
console.log(JSON.stringify(counts));
if (counts.errors) process.exitCode = 1;
