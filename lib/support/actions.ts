"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  requireCurrentUserContext,
  requireInternalUserContext,
} from "@/lib/auth/context";
import { database, tickets, workflows } from "./data";
import { submission, receipt, destination, pageSize } from "./model";

export async function sendRequest(_: string, form: FormData): Promise<string> {
  const parsed = submission.safeParse(Object.fromEntries(form));
  if (!parsed.success)
    return "Check the fields and include a message of up to 3,000 characters.";
  const v = parsed.data;
  const internal = v.operation === "reply" || v.operation === "resolve";
  const ctx = internal
    ? await requireInternalUserContext()
    : await requireCurrentUserContext();
  if (!ctx || ctx.role === "read_only")
    return "Your account cannot send requests.";
  if (form.get("membership") !== ctx.membership.id)
    return "Your workspace changed. Reload before sending.";
  const db = await database();
  const creating = v.operation === "create";
  let org = ctx.organization.id;
  let id: string;
  try {
    if (!creating) {
      const { data } = await tickets(db, ctx, internal)
        .eq("id", v.ticket)
        .maybeSingle()
        .throwOnError();
      if (!data) return "This request is unavailable.";
      org = data.organization_id;
    } else if (
      v.workflow &&
      !(await workflows(db, org)).some((w) => w.id === v.workflow)
    )
      return "Choose an available workflow.";
    const { data, error } = await db.rpc("post_support_message", {
      org,
      ticket: creating ? null : v.ticket,
      expected: creating ? null : v.revision,
      operation: v.operation,
      message: v.message,
      topic: creating ? v.subject : null,
      category_name: creating ? v.category : null,
      workflow: creating ? v.workflow || null : null,
      nonce: creating ? v.nonce : null,
    });
    if (error?.code === "PT409")
      return "A newer reply arrived. Copy your message and refresh the conversation before sending.";
    if (error || !data) throw new Error();
    id = data;
  } catch {
    return "We couldn’t confirm delivery. Check the conversation or try again.";
  }
  const path = internal ? "/internal/support" : "/help";
  revalidatePath(path);
  revalidatePath("/notifications");
  redirect(path + "?thread=" + id + "#latest");
}

export async function readNotices(_: string, form: FormData): Promise<string> {
  const ctx = await requireCurrentUserContext();
  if (!ctx) return "Sign in to read your updates.";
  const values = form.getAll("notice");
  if (!values.length || values.length > pageSize)
    return "Select a valid update.";
  const open = form.get("open") === "yes";
  let path = "";
  try {
    const rows = z
      .array(receipt)
      .parse(values.map((v) => JSON.parse(String(v))));
    const db = await database();
    const { error } = await db.from("notification_reads").upsert(
      rows.map((n) => ({
        ...n,
        organization_id: ctx.organization.id,
        membership_id: ctx.membership.id,
      })),
      { ignoreDuplicates: true },
    );
    if (error) throw new Error();
    if (open && rows.length === 1) path = destination(rows[0]);
  } catch {
    return "This update may have changed. Refresh the page and try again.";
  }
  revalidatePath("/notifications");
  if (path) redirect(path);
  return "";
}
