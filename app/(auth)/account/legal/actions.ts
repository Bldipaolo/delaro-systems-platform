"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getLegalContext } from "@/lib/auth/context";
import { createClient } from "@/lib/supabase/server";
import { canViewInternalWorkspace } from "@/lib/auth/permissions";

const uuid = z.string().uuid();
const text = z.string().trim().min(3).max(1800);
const schema = z.discriminatedUnion("op", [
  z.object({
    op: z.literal("accept"),
    document: uuid,
    confirm: z.literal("yes"),
    authority: z.literal("yes").optional(),
  }),
  z.object({
    op: z.literal("request"),
    category: z.enum([
      "access",
      "correction",
      "deletion",
      "export",
      "objection",
      "security",
      "offboarding",
    ]),
    message: text,
  }),
  z.object({
    op: z.literal("respond"),
    ticket: uuid,
    state: z.enum(["review", "waiting", "resolved", "declined"]),
    response: text,
  }),
  z.object({
    op: z.literal("close_access"),
    ticket: uuid,
    confirmation: z.literal("CLOSE ACCESS"),
    response: text,
  }),
  z.object({
    op: z.literal("publish"),
    kind: z.enum([
      "terms",
      "privacy",
      "providers",
      "ai",
      "msa",
      "sow",
      "dpa",
      "nda",
      "sla",
    ]),
    version: z.string().trim().min(1).max(64),
    body: z.string().trim().min(80).max(60000),
    audience: z.enum(["individual", "reference", "company"]),
    signer: z.union([uuid, z.literal("")]),
    review: z.literal("APPROVED"),
  }),
  z.object({
    op: z.literal("file"),
    doc: uuid,
    operation: z.enum([
      "hold",
      "release",
      "review",
      "remove",
      "restore",
      "purge",
    ]),
    rationale: z.string().trim().min(5).max(400),
    review_date: z.union([z.string().date(), z.literal("")]),
    confirmation: z.string().optional(),
  }),
]);

export async function submitGovernance(form: FormData) {
  const ctx = await getLegalContext();
  const db = await createClient();
  if (!ctx || !db) redirect("/login");
  const dest =
    form.get("from") === "admin" && canViewInternalWorkspace(ctx.role)
      ? "/internal/governance"
      : "/account/legal";
  const result = schema.safeParse(Object.fromEntries(form));
  if (!result.success || form.get("workspace") !== ctx.organization.id)
    redirect(dest + "?notice=invalid");
  const { op, ...payload } = result.data;
  if (op !== "request" && op !== "accept" && ctx.role !== "delaro_admin")
    redirect(dest + "?notice=denied");
  if (op === "accept" && canViewInternalWorkspace(ctx.role))
    redirect(dest + "?notice=denied");
  const org = ctx.organization.id;
  let error;
  if (result.data.op === "file") {
    const { doc, operation, rationale, review_date, confirmation } =
      result.data;
    if (operation === "purge" && confirmation !== "PURGE")
      redirect(dest + "?notice=invalid");
    ({ error } = await db.rpc("manage_document", {
      org,
      doc,
      operation,
      rationale,
      review_date: review_date || null,
      confirmation: confirmation || null,
    }));
  } else {
    ({ error } = await db.rpc("governance_write", { org, op, payload }));
  }
  if (error) redirect(dest + "?notice=denied");
  revalidatePath("/", "layout");
  redirect(dest + "?notice=" + op);
}

// Keep a pending agreement in one workspace from trapping a multi-client user.
export async function selectLegalWorkspace(form: FormData) {
  const ctx = await getLegalContext();
  const org = form.get("workspace");
  if (
    !ctx ||
    typeof org !== "string" ||
    !ctx.organizations.some((o) => o.id === org)
  )
    redirect("/account/legal?notice=denied");
  (await cookies()).set("delaro_active_organization", org, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 31536000,
  });
  redirect("/account/legal");
}
