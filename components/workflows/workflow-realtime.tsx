"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export function WorkflowRealtime({ enabled, workflow }: { enabled: boolean; workflow?: string | null }) {
  const router = useRouter();
  const [state, setState] = useState<"connecting" | "live" | "fallback">(enabled ? "connecting" : "fallback");

  useEffect(() => {
    if (!enabled) return;
    // Execution reports and measurement evidence can arrive in either order.
    // Refresh server projections without subscribing browsers to private measurement tables.
    let pending: number | undefined, followUp: number | undefined;
    function refresh() {
      if (!document.hidden) router.refresh();
    }
    function changed() {
      if (document.hidden || pending !== undefined) return;
      pending = window.setTimeout(() => {
        pending = undefined;
        refresh();
        window.clearTimeout(followUp);
        followUp = window.setTimeout(refresh, 4000);
      }, 600);
    }
    const fallback = window.setInterval(refresh, 30_000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    let disposed = false;
    let unsubscribe: (() => void) | undefined;
    void import("@/lib/supabase/client")
      .then(({ createClient }) => {
        if (disposed) return;
        const client = createClient();
        if (!client) {
          setState("fallback");
          return;
        }
        const id = workflow && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(workflow) ? workflow : null;
        const channel = client
          .channel("client-workflow-executions:" + (id ?? "workspace"))
          .on("postgres_changes", {
            event: "*", schema: "public", table: "workflow_executions",
            ...(id ? {filter: "workflow_id=eq." + id} : {}),
          }, changed)
          .subscribe(
            (status) =>
              !disposed &&
              setState(
                status === "SUBSCRIBED"
                  ? "live"
                  : status === "CHANNEL_ERROR" || status === "CLOSED" || status === "TIMED_OUT"
                    ? "fallback"
                    : "connecting",
              ),
          );
        unsubscribe = () => {
          void client.removeChannel(channel);
        };
      })
      .catch(() => {
        if (!disposed) setState("fallback");
      });
    return () => {
      window.clearInterval(fallback);
      window.clearTimeout(pending);
      window.clearTimeout(followUp);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
      disposed = true;
      unsubscribe?.();
    };
  }, [enabled, router, workflow]);

  return (
    <div className={`workflow-live-state workflow-live-${state}`} role="status" aria-live="polite">
      <span aria-hidden="true" />
      {state === "live" ? "Live updates" : state === "connecting" ? "Connecting" : "Periodic refresh"}
      <button type="button" onClick={() => router.refresh()}>
        Refresh now
      </button>
    </div>
  );
}
