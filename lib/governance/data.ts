import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Agreement, Receipt, Ticket, Update } from "./policies";

export async function governanceRecords(org: string) {
  const client = await createClient();
  if (!client) throw new Error("An active workspace is required.");
  const [documents, receipts, cases, updates, ready] = await Promise.all([
    client
      .from("legal_documents")
      .select("id,kind,version,body,audience,signer_id,published_at")
      .eq("organization_id", org)
      .order("published_at", { ascending: false })
      .order("id", { ascending: false })
      .throwOnError(),
    client
      .from("legal_acceptances")
      .select("document_id,membership_id,accepted_at")
      .eq("organization_id", org)
      .order("accepted_at", { ascending: false })
      .throwOnError(),
    client
      .from("governance_cases")
      .select("id,membership_id,category,message,created_at")
      .eq("organization_id", org)
      .order("created_at", { ascending: false })
      .throwOnError(),
    client
      .from("governance_updates")
      .select("id,case_id,state,response,created_at")
      .eq("organization_id", org)
      .order("created_at", { ascending: false })
      .throwOnError(),
    client.rpc("workspace_ready", { org }).throwOnError(),
  ]);
  return {
    documents: documents.data as Agreement[],
    receipts: receipts.data as Receipt[],
    cases: cases.data as Ticket[],
    updates: updates.data as Update[],
    ready: ready.data === true,
  };
}
