"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { workflowSelectionParam } from "@/lib/operating/workflow-selection";

export function WorkflowPicker({
  options,
  selected,
  path = "/workflows",
}: {
  options: { id: string; name: string }[];
  selected: string[];
  path?: "/workflows" | "/internal/fleet" | "/internal/results";
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [picked, setPicked] = useOptimistic(selected);
  const checked = new Set(picked);
  if (options.length === 1 && checked.has(options[0].id)) return null;

  function update(ids: string[]) {
    const query = new URLSearchParams(params);
    query.delete("forClient");
    const value = workflowSelectionParam(ids, options.length);
    if (value === undefined) query.delete("workflows");
    else query.set("workflows", value);
    startTransition(() => {
      setPicked(ids);
      router.replace(path + (query.size ? "?" + query : ""), { scroll: false });
    });
  }

  return (
    <div className="workflow-picker" role="group" aria-label="Filter by workflow" aria-busy={pending}>
      <span>Show workflows</span>
      {options.map(({ id, name }) => (
        <label key={id}>
          <input
            type="checkbox"
            checked={checked.has(id)}
            onChange={(event) =>
              update(event.target.checked ? [...picked, id] : picked.filter((item) => item !== id))
            }
          />
          {name}
        </label>
      ))}
      <button
        type="button"
        onClick={() => update(options.map((f) => f.id))}
        disabled={picked.length === options.length}
      >
        Select all
      </button>
      <button type="button" onClick={() => update([])} disabled={!picked.length}>
        Clear selection
      </button>
    </div>
  );
}
