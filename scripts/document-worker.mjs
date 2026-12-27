// Run only on a trusted worker. Never forward file contents to a scanning API.
import { inspectDocument } from "./scan-file.mjs";
import { createClient } from "@supabase/supabase-js";
import { validObject } from "../lib/governance/scan.mjs";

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
  if (error) throw new Error("Download failed");
  const status = await inspectDocument(data, file);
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
