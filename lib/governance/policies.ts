export const labels = {
  terms: "Portal Terms of Service",
  privacy: "Portal Privacy Notice",
  providers: "Subprocessors and integrations",
  ai: "AI and automation addendum",
  msa: "Master services agreement",
  sow: "Statement of work",
  dpa: "Data processing agreement",
  nda: "Confidentiality agreement",
  sla: "Service levels and support",
} as const;
export type Kind = keyof typeof labels;
export const requests = {
  access: "Access my information",
  correction: "Correct my information",
  deletion: "Request deletion",
  export: "Request a copy",
  objection: "Object to a use",
  security: "Report a security concern",
  offboarding: "End workspace access",
} as const;
export const states = {
  review: "In review",
  waiting: "Waiting for information",
  resolved: "Resolved",
  declined: "Declined",
  access_closed: "Access closed",
} as const;
export type Agreement = {
  id: string;
  kind: Kind;
  version: string;
  body: string;
  audience: "individual" | "reference" | "company";
  signer_id: string | null;
  published_at: string;
};
export type Receipt = {
  document_id: string;
  membership_id: string;
  accepted_at: string;
};
export type Ticket = {
  id: string;
  membership_id: string;
  category: keyof typeof requests;
  message: string;
  created_at: string;
};
export type Update = {
  id: string;
  case_id: string;
  state: keyof typeof states;
  response: string;
  created_at: string;
};
export function latestVersions(documents: Agreement[]) {
  // Supabase orders by full timestamp and UUID before serializing the result.
  const current = new Map<Kind, string>();
  for (const doc of documents)
    if (!current.has(doc.kind)) current.set(doc.kind, doc.id);
  return current;
}
export function receiptFor(
  doc: Agreement,
  receipts: Receipt[],
  member: string,
) {
  return receipts.find(
    (r) =>
      r.document_id === doc.id && r.membership_id === (doc.signer_id ?? member),
  );
}
export function canRespond(doc: Agreement, member: string, role: string) {
  if (
    doc.audience === "reference" ||
    !["client_admin", "client_user", "read_only"].includes(role)
  )
    return false;
  return doc.audience === "company"
    ? role === "client_admin" && doc.signer_id === member
    : true;
}
