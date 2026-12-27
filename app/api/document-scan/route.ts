import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { isValidCronAuthorization } from "@/lib/measurement-sources/scheduler-protocol";
import { issueTicket, verifyTicket } from "@/lib/governance/scan-ticket";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const next = z.strictObject({
  action: z.literal("next"),
  after: z.uuid().optional(),
});
const report = z.strictObject({
  action: z.literal("report"),
  id: z.uuid(),
  expires: z.number().int(),
  ticket: z.string().length(64),
  result: z.enum(["blocked", "clean"]),
});
const schema = z.discriminatedUnion("action", [next, report]);
const fields =
  "id,organization_id,storage_path,updated_at,mime_type,size_bytes";

function reply(status: number, body: unknown = { ok: false }) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function POST(request: Request) {
  const scope = z.uuid().safeParse(process.env.DOCUMENT_SCAN_ORGANIZATION_ID);
  const key = process.env.CRON_SECRET;
  const secret = process.env.DOCUMENT_SCAN_SECRET;
  if (
    !scope.success ||
    !key ||
    key.length < 24 ||
    key === secret ||
    secret === process.env.SUPABASE_SERVICE_ROLE_KEY ||
    !isValidCronAuthorization(request.headers.get("authorization"), secret)
  )
    return reply(401);

  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return reply(415);
  const raw = await request.text().catch(() => "");
  if (raw.length > 1024) return reply(413);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return reply(400);
  }
  const input = schema.safeParse(body);
  if (!input.success) return reply(400);

  try {
    const db = createAdminClient();
    const org = scope.data;
    const task = input.data;
    let query = db
      .from("client_documents")
      .select(fields)
      .eq("organization_id", org)
      .eq("scan_status", "pending")
      .is("removed_at", null)
      .is("purged_at", null)
      .eq("purging", false);
    if (task.action === "report") query = query.eq("id", task.id);
    else if (task.after) query = query.gt("id", task.after);
    const { data: file } = await query
      .order("id")
      .limit(1)
      .maybeSingle()
      .throwOnError();
    if (task.action === "report") {
      if (!file || !verifyTicket(file, key, task.expires, task.ticket))
        return reply(409);
      const { data } = await db
        .from("client_documents")
        .update({
          scan_status: task.result,
          scanned_at: new Date().toISOString(),
        })
        .eq("id", file.id)
        .eq("organization_id", org)
        .eq("updated_at", file.updated_at)
        .eq("scan_status", "pending")
        .eq("purging", false)
        .is("removed_at", null)
        .is("purged_at", null)
        .select("id")
        .maybeSingle()
        .throwOnError();
      return data ? reply(200, { ok: true }) : reply(409);
    }

    if (!file) return reply(200, { job: null });
    const path = file.storage_path;
    if (
      !path.startsWith(org + "/") ||
      !/^[a-f0-9-]{36}\.(pdf|jpg|jpeg|png|xlsx|docx)$/.test(
        path.slice(org.length + 1),
      )
    ) {
      return reply(200, { skip: file.id });
    }
    const { data } = await db.storage
      .from("client-documents")
      .createSignedUrl(path, 60);
    if (!data?.signedUrl) return reply(200, { skip: file.id });
    const expires = Date.now() + 180000;
    return reply(200, {
      job: {
        id: file.id,
        mime_type: file.mime_type,
        size_bytes: file.size_bytes,
        url: data.signedUrl,
        expires,
        ticket: issueTicket(file, key, expires),
      },
    });
  } catch {
    console.error("Document scan queue unavailable");
    return reply(503);
  }
}
