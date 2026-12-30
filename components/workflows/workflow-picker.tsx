"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { workflowFilterQuery } from "@/lib/operating/workflow-selection";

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
    const query = workflowFilterQuery(params.toString(), ids, options.length);
    const href = query ? path + "?" + query : path;
    // Remount the server-rendered charts when leaving an empty selection.
    // A soft transition can update the checkboxes but leave the empty table mounted.
    if (!selected.length && ids.length) {
      window.location.replace(href);
      return;
    }
    startTransition(() => {
      setPicked(ids);
      router.replace(href, { scroll: false });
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
