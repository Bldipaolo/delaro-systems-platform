"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireInternalUserContext } from "@/lib/auth/context";
import { canViewInternalWorkspace } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import type { ValueEditorData } from "@/lib/operating/workflow-value";

export async function saveWorkflowValue(_previous: string, form: FormData) {
  const parsed = z
    .object({ org: z.uuid(), workflow: z.uuid(), intent: z.enum(["draft", "publish", "withdraw"]) })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return "Check the workflow and try again.";
  const { org, workflow, intent } = parsed.data;
  const ctx = await requireInternalUserContext();
  if (!ctx?.memberships.some((m) => m.organizationId === org && canViewInternalWorkspace(m.role)))
    return "Internal access required for this client.";
  const db = await createClient();
  if (!db) return "This workspace is unavailable.";
  const { data, error } = await db.rpc("workflow_value_summary", { org, editing: workflow });
  const editor = data as ValueEditorData | null;
  if (error || editor?.listed == null) return "This workflow is unavailable.";
  const table = db.from("workflow_value_rules");
  if (intent === "withdraw") {
    const result = await table
      .delete()
      .eq("organization_id", org)
      .eq("workflow_id", workflow)
      .eq("stage", "published");
    if (result.error) return "Could not withdraw this estimate. Try again.";
  } else {
    const rate = z
      .string()
      .regex(/^\d+(\.\d{1,2})?$/)
      .transform(Number)
      .pipe(z.number().positive().max(1000000));
    const rule = z
      .object({
        kind: z.enum(["minutes", "usd"]),
        unit: z.string().trim().min(1).max(60),
        low: rate,
        high: rate,
        source: z.string(),
        count: z
          .string()
          .regex(/^\d+$/)
          .transform(Number)
          .pipe(z.number().int().positive().max(10000000))
          .optional(),
      })
      .safeParse(Object.fromEntries(form));
    if (!rule.success || rule.data.low > rule.data.high)
      return "Check the unit, range and quantity. Use positive values and up to two decimal places.";
    const { kind, unit, low, high, source, count } = rule.data;
    const spec = editor.sources.find((s) => s.metric + "/" + s.version === source);
    if (!spec && source !== "manual" && source !== "rate") return "Select an available volume source.";
    if (source === "manual" && !count) return "Enter the number of completed units.";
    if (intent === "publish" && !editor.listed)
      return "Show the workflow in the client workspace before publishing.";
    const row = {
      organization_id: org,
      workflow_id: workflow,
      kind,
      unit_name: unit,
      low,
      high,
      manual_count: source === "manual" ? count : null,
      metric_id: spec?.metric ?? null,
      definition_version: spec?.version ?? null,
      updated_at: new Date().toISOString(),
    };
    const stages = intent === "publish" ? ["draft", "published"] : ["draft"];
    const result = await table.upsert(
      stages.map((stage) => ({ ...row, stage })),
      { onConflict: "organization_id,workflow_id,stage" },
    );
    if (result.error) return "Could not save this calculation. Refresh and try again.";
  }
  for (const path of [
    "/overview",
    "/impact",
    "/workflows",
    "/workflows/" + workflow,
    "/internal/workflows/" + workflow,
    "/internal/fleet",
    "/internal/results",
    "/portfolio",
    "/clients",
  ])
    revalidatePath(path);
  return intent === "publish"
    ? "Published to the client dashboard."
    : intent === "withdraw"
      ? "Removed from the client dashboard. Draft retained."
      : "Draft saved. The client dashboard is unchanged.";
}
