import { createHmac, timingSafeEqual } from "node:crypto";

export type PendingDocument = {
  id: string;
  organization_id: string;
  storage_path: string;
  mime_type: string;
  size_bytes: number;
  updated_at: string;
};

export function issueTicket(
  file: PendingDocument,
  serverKey: string,
  expires: number,
) {
  // Only the portal knows this signing key. A worker cannot invent jobs.
  const fields = [
    file.organization_id,
    file.id,
    file.storage_path,
    file.updated_at,
    file.mime_type,
    file.size_bytes,
    expires,
  ];
  return createHmac("sha256", serverKey)
    .update("document-scan-v1\n")
    .update(JSON.stringify(fields))
    .digest("hex");
}

export function verifyTicket(
  file: PendingDocument,
  serverKey: string,
  expires: number,
  ticket: string,
  now = Date.now(),
) {
  if (
    !Number.isSafeInteger(expires) ||
    expires <= now ||
    !/^[0-9a-f]{64}$/.test(ticket)
  )
    return false;
  return timingSafeEqual(
    Buffer.from(ticket),
    Buffer.from(issueTicket(file, serverKey, expires)),
  );
}
