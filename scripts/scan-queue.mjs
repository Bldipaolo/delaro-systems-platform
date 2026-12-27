// Run on the designated private host. No service role or database access.
import { inspectDocument } from "./scan-file.mjs";

const counts = { clean: 0, blocked: 0, errors: 0 };
const secret = process.env.DOCUMENT_SCAN_SECRET;

function origin(value) {
  const url = new URL(value);
  const local = url.hostname === "127.0.0.1" && url.protocol === "http:";
  if (
    (!local && url.protocol !== "https:") ||
    url.origin !== value.replace(/\/$/, "")
  ) {
    throw new Error("Expected HTTPS origin");
  }
  return url.origin;
}

async function request(portal, data) {
  const response = await fetch(portal + "/api/document-scan", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + secret,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
    redirect: "error",
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error("Queue unavailable");
  return response.json();
}

async function run() {
  if (!secret || secret.length < 24) throw new Error("Missing worker secret");
  const portal = origin(process.env.DOCUMENT_SCAN_PORTAL);
  const storage = origin(process.env.SUPABASE_URL);
  let after;
  for (;;) {
    const { job, skip } = await request(portal, { action: "next", after });
    if (job === null) break;
    const id = skip || job?.id;
    if (!/^[0-9a-f-]{36}$/.test(id) || (after && id <= after))
      throw new Error("Invalid cursor");
    after = id;
    try {
      if (skip) throw new Error("Unavailable object");
      const url = new URL(job.url);
      if (
        url.origin !== storage ||
        !url.pathname.startsWith("/storage/v1/object/sign/client-documents/")
      )
        throw new Error("Unexpected storage location");
      const response = await fetch(url, {
        redirect: "error",
        signal: AbortSignal.timeout(20000),
      });
      if (response.status !== 200) throw new Error("Download failed");
      const result = await inspectDocument(await response.blob(), job);
      if (result === "pending") throw new Error("Scanner unavailable");
      const receipt = await request(portal, {
        action: "report",
        id,
        expires: job.expires,
        ticket: job.ticket,
        result,
      });
      if (receipt.ok !== true) throw new Error("Report unavailable");
      counts[result]++;
    } catch {
      counts.errors++;
    }
  }
}
try {
  await run();
} catch {
  counts.errors++;
}
// Never log exceptions, URLs, document metadata or response bodies.
console.log(JSON.stringify(counts));
if (counts.errors) process.exitCode = 1;
