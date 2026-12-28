import { notFound } from "next/navigation";
import { z } from "zod";
import {
  requireCurrentUserContext,
  requireInternalUserContext,
  type UserOrganizationContext,
} from "@/lib/auth/context";
import { canViewInternalWorkspace } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import {
  pageNumber,
  pageSize,
  type Receipt,
  type labels,
  type states,
} from "./model";

export type Ticket = {
  id: string;
  organization_id: string;
  subject: string;
  status: keyof typeof states;
  category: keyof typeof labels;
  revision: number;
  updated_at: string;
  requester_id: string;
  workflow_id: string | null;
};
export type Message = {
  revision: number;
  body: string;
  action: "create" | "reply" | "resolve" | "followup";
  created_at: string;
};
export type Notice = Receipt & {
  title: string;
  status: string;
  occurred_at: string;
  read_at: string | null;
};
export type Query = {
  thread?: string;
  page?: string;
  filter?: string;
  workflow?: string;
};

export const internalOrgs = (ctx: UserOrganizationContext) =>
  ctx.memberships
    .filter((m) => canViewInternalWorkspace(m.role))
    .map((m) => m.organizationId);
export async function database() {
  const db = await createClient();
  if (!db) throw new Error("Support is unavailable.");
  return db;
}
type Db = Awaited<ReturnType<typeof database>>;
export function tickets(
  db: Db,
  ctx: UserOrganizationContext,
  internal: boolean,
) {
  const q = db
    .from("support_requests")
    .select(
      "id,organization_id,requester_id,category,subject,workflow_id,status,revision,updated_at",
    );
  return internal
    ? q.in("organization_id", internalOrgs(ctx))
    : q
        .eq("organization_id", ctx.organization.id)
        .eq("requester_id", ctx.membership.id);
}
export async function workflows(db: Db, org: string) {
  const { data } = await db
    .rpc("get_client_workflow_monitoring", { target_organization_id: org })
    .throwOnError();
  return (data as { workflow_id: string; workflow_name: string }[]).map(
    (w) => ({ id: w.workflow_id, name: w.workflow_name }),
  );
}
async function requesterName(db: Db, row: Ticket) {
  const { data: m } = await db
    .from("organization_memberships")
    .select("user_id")
    .eq("organization_id", row.organization_id)
    .eq("id", row.requester_id)
    .maybeSingle()
    .throwOnError();
  if (!m) return null;
  const { data: p } = await db
    .from("profiles")
    .select("full_name,email")
    .eq("id", m.user_id)
    .maybeSingle()
    .throwOnError();
  return p?.full_name || p?.email || null;
}
export async function supportDesk(internal: boolean, params: Query) {
  const ctx = internal
    ? await requireInternalUserContext()
    : await requireCurrentUserContext();
  if (!ctx) return null;
  const db = await database();
  const orgName = (id: string) =>
    ctx.organizations.find((o) => o.id === id)?.name;
  const canWrite = ctx.role !== "read_only";
  if (params.thread !== undefined) {
    if (!z.uuid().safeParse(params.thread).success) notFound();
    const { data } = await tickets(db, ctx, internal)
      .eq("id", params.thread)
      .maybeSingle()
      .throwOnError();
    if (!data) notFound();
    const row = data as Ticket;
    const start = (pageNumber(params.page) - 1) * pageSize;
    const [messages, options, requester] = await Promise.all([
      db
        .from("support_messages")
        .select("revision,body,action,created_at")
        .eq("organization_id", row.organization_id)
        .eq("request_id", row.id)
        .lte("revision", row.revision)
        .order("revision", { ascending: false })
        .range(start, start + pageSize - 1)
        .throwOnError(),
      row.workflow_id ? workflows(db, row.organization_id) : [],
      internal ? requesterName(db, row) : null,
    ]);
    return {
      view: "thread" as const,
      membership: ctx.membership.id,
      canWrite,
      row,
      organization: orgName(row.organization_id),
      requester,
      workflow: options.find((w) => w.id === row.workflow_id)?.name,
      messages: (messages.data as Message[]).reverse(),
    };
  }
  const start = (pageNumber(params.page) - 1) * pageSize;
  const q = tickets(db, ctx, internal);
  if (internal && params.filter === "open") q.eq("status", "open");
  const [res, options] = await Promise.all([
    q
      .order("updated_at", { ascending: false })
      .order("id")
      .range(start, start + pageSize)
      .throwOnError(),
    !internal && canWrite ? workflows(db, ctx.organization.id) : [],
  ]);
  return {
    view: "list" as const,
    membership: ctx.membership.id,
    canWrite,
    options,
    hasMore: res.data.length > pageSize,
    rows: (res.data as Ticket[])
      .slice(0, pageSize)
      .map((row) => ({ ...row, organization: orgName(row.organization_id) })),
  };
}
export async function notifications(page: number, unread: boolean) {
  const ctx = await requireCurrentUserContext();
  if (!ctx) return [];
  const db = await database();
  const q = db
    .from("workspace_notifications")
    .select("kind,item_id,title,status,version,occurred_at,read_at")
    .eq("organization_id", ctx.organization.id)
    .eq("membership_id", ctx.membership.id);
  if (unread) q.is("read_at", null);
  const start = (page - 1) * pageSize;
  const res = await q
    .order("occurred_at", { ascending: false })
    .order("kind")
    .order("item_id")
    .range(start, start + pageSize)
    .throwOnError();
  return res.data as Notice[];
}
