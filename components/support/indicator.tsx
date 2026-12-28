"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useSearchParams, useRouter } from "next/navigation";

export function Indicator({ internal = false }: { internal?: boolean }) {
  const [count, setCount] = useState<number | null>(null);
  const router = useRouter();
  const path = usePathname();
  const search = useSearchParams().toString();
  useEffect(() => {
    const controller = new AbortController();
    let loading = false;
    let previous: number | undefined;
    const inbox =
      path === "/notifications" ||
      (path === "/internal/support" &&
        !new URLSearchParams(search).has("thread"));
    const refresh = async () => {
      if (document.hidden || loading) return;
      loading = true;
      try {
        const res = await fetch(
          internal ? "/api/notifications?view=internal" : "/api/notifications",
          { cache: "no-store", signal: controller.signal },
        );
        if (!res.ok || res.redirected) throw new Error();
        const data = await res.json();
        if (!controller.signal.aborted) {
          setCount(data.count);
          if (inbox && previous !== undefined && previous !== data.count)
            router.refresh();
          previous = data.count;
        }
      } catch {
        if (!controller.signal.aborted) setCount(null);
      } finally {
        loading = false;
      }
    };
    refresh();
    const timer = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("delaro-notices", refresh);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("delaro-notices", refresh);
    };
  }, [path, search, internal, router]);
  const label = internal ? "Support requests awaiting reply" : "Notifications";
  const title =
    count === null
      ? label
      : internal
        ? label + " · " + count
        : label + " · " + count + " unread";
  return (
    <Link
      href={internal ? "/internal/support?filter=open" : "/notifications"}
      className="support-indicator"
      title={title}
      aria-label={title}
      prefetch={false}
    >
      <svg
        width="19"
        height="19"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {internal ? (
          <path d="M4 4h16v13H9l-5 4zM8 9h8m-8 4h4" />
        ) : (
          <path d="M5 10a7 7 0 0 1 14 0c0 5 2 5 2 7H3c0-2 2-2 2-7ZM10 20q2 2 4 0" />
        )}
      </svg>
      {!!count && <span>{count > 99 ? "99+" : count}</span>}
    </Link>
  );
}
