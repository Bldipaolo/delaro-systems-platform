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
  const [message, action, busy] = useActionState(saveWorkflowValue, "");
  const preview = unit.trim() && +low > 0 && +high >= +low && +high <= 1000000
    ? estimateDisplay({ kind, unit: unit.trim(), low: +low, high: +high, count: editor.runs, days: [] })
    : null;
  return (
    <section className="workflow-performance value-editor" id="value">
      <p className="eyebrow">
        {client} · {published && editor.listed ? "Live rate" : draft ? "Internal draft" : "Internal only"}
      </p>
      <h2>Value</h2>
      <p>
        {published && editor.listed
          ? "Currently on the client dashboard · " +
            estimateDisplay(published).value +
            " · " +
            estimateDisplay(published).note
          : "Set a rate to start tracking value automatically. Drafts stay private."}
      </p>
      <form action={action}>
        <input type="hidden" name="org" value={org} />
        <input type="hidden" name="workflow" value={workflow} />
        <fieldset disabled={busy}>
          <label>
            Value per run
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
              <option value="usd">Estimated value (USD)</option>
            </select>
          </label>
          <label>
            Work represented by one run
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
        </fieldset>
        <p>
          Every run counts once, including failures. The rate applies to the entire history and updates
          the dashboard as new runs arrive. Enter the same amount twice for a fixed rate.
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
            {published ? "Update live rate" : "Save live rate"}
          </button>
          {published && (
            <button name="intent" value="withdraw" formNoValidate disabled={busy}>
              Deactivate rate
            </button>
          )}
        </div>
        {!editor.listed && <p>Enable client visibility for this workflow before activating a rate.</p>}
        <p role="status">{busy ? "Saving…" : message}</p>
      </form>
    </section>
  );
}
