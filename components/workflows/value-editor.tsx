"use client";

import { useActionState, useState } from "react";
import { saveWorkflowValue } from "@/app/(delaro)/internal/workflows/value-actions";
import { estimateDisplay, type Estimate, type ValueEditorData } from "@/lib/operating/workflow-value";

export function ValueEditor({
  org,
  workflow,
  client,
  editor,
}: {
  org: string;
  workflow: string;
  client: string;
  editor: ValueEditorData;
}) {
  const published = editor.rules.find((r) => r.stage === "published");
  const draft = editor.rules.find((r) => r.stage === "draft") ?? published;
  const [kind, setKind] = useState<Estimate["kind"]>(draft?.kind ?? "minutes");
  const [unit, setUnit] = useState(draft?.unit ?? "");
  const [low, setLow] = useState(draft?.low.toString() ?? "");
  const [high, setHigh] = useState(draft?.high.toString() ?? "");
  const [volume, setVolume] = useState(
    draft?.automatic ? draft.metric + "/" + draft.version : draft?.count ? "manual" : "rate",
  );
  const [manual, setManual] = useState(draft?.automatic ? "" : (draft?.count?.toString() ?? ""));
  const [message, action, busy] = useActionState(saveWorkflowValue, "");
  const spec = editor.sources.find((s) => s.metric + "/" + s.version === volume);
  const count = spec?.count || (volume === "manual" ? Number(manual) : null);
  const preview =
    unit.trim() &&
    +low > 0 &&
    +high >= +low &&
    +high <= 1000000 &&
    (volume !== "manual" || (Number.isInteger(count) && Number(manual) > 0))
      ? estimateDisplay({ kind, unit: unit.trim(), low: +low, high: +high, count, automatic: !!spec })
      : null;
  return (
    <section className="workflow-performance value-editor" id="value">
      <p className="eyebrow">
        {client} · {published && editor.listed ? "Published" : draft ? "Internal draft" : "Internal only"}
      </p>
      <h2>Value</h2>
      <p>
        {published && editor.listed
          ? "Currently on the client dashboard · " +
            estimateDisplay(published).value +
            " · " +
            estimateDisplay(published).note
          : "This estimate is visible only to Delaro until you publish it."}
      </p>
      <form action={action}>
        <input type="hidden" name="org" value={org} />
        <input type="hidden" name="workflow" value={workflow} />
        <fieldset disabled={busy}>
          <label>
            Value per unit
            <select
              name="kind"
              value={kind}
              onChange={(e) => {
                setKind(e.target.value as Estimate["kind"]);
                setLow("");
                setHigh("");
              }}
            >
              <option value="minutes">Manual time (minutes)</option>
              <option value="usd">Savings (USD)</option>
            </select>
          </label>
          <label>
            Unit of work
            <input
              name="unit"
              maxLength={60}
              required
              placeholder="e.g. email draft"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
            />
          </label>
          <label>
            Low estimate
            <input
              type="number"
              min="0.01"
              max="1000000"
              step="0.01"
              required
              name="low"
              value={low}
              onChange={(e) => setLow(e.target.value)}
            />
          </label>
          <label>
            High estimate
            <input
              type="number"
              min={Number(low) || 0.01}
              max="1000000"
              step="0.01"
              required
              name="high"
              value={high}
              onChange={(e) => setHigh(e.target.value)}
            />
          </label>
          <label className="value-source">
            Completed units
            <select name="source" value={volume} onChange={(e) => setVolume(e.target.value)}>
              <option value="rate">Show the per-unit estimate only</option>
              <option value="manual">Enter a total to date</option>
              {editor.sources.map((s) => (
                <option key={s.metric + "/" + s.version} value={s.metric + "/" + s.version}>
                  Automatic · {s.name} · {s.count} qualifying runs
                </option>
              ))}
              {draft?.automatic &&
                !editor.sources.some((s) => s.metric === draft.metric && s.version === draft.version) && (
                  <option disabled value={draft.metric + "/" + draft.version}>
                    Source unavailable · choose another
                  </option>
                )}
            </select>
          </label>
          {volume === "manual" && (
            <label>
              Completed to date
              <input
                required
                type="number"
                min="1"
                max="10000000"
                step="1"
                name="count"
                value={manual}
                onChange={(e) => setManual(e.target.value)}
              />
            </label>
          )}
        </fieldset>
        <p>
          {spec
            ? "Use this source only if one successful, representative run completes one unit. Publish once. The dashboard includes qualifying history and updates as new measurements arrive."
            : "Use the same low and high estimates for a fixed rate."}
        </p>
        <div className="value-preview" aria-live="polite">
          <strong>{preview?.value ?? "Enter a range to preview"}</strong>
          {preview && (
            <span>
              {preview.calculation} · {preview.note}
            </span>
          )}
        </div>
        {kind === "minutes" && (
          <p>Manual time estimates the work a person would do. Review and editing time still need to be deducted to calculate net savings.</p>
        )}
        <div className="value-actions">
          <button name="intent" value="draft" disabled={busy}>
            Save draft
          </button>
          <button name="intent" value="publish" disabled={busy || !editor.listed}>
            {published ? "Update client calculation" : "Publish to client"}
          </button>
          {published && (
            <button name="intent" value="withdraw" formNoValidate disabled={busy}>
              Unpublish
            </button>
          )}
        </div>
        {!editor.listed && <p>Enable client visibility for this workflow before publishing.</p>}
        <p role="status">{busy ? "Saving…" : message}</p>
      </form>
    </section>
  );
}
