"use client";
import { Indicator } from "@/components/support/indicator";
import { usePathname, useSearchParams } from "next/navigation";
import { WorkflowRealtime } from "@/components/workflows/workflow-realtime";
import Link from "next/link";
import { ArrowIcon } from "./icons";
import { DemoControls } from "./demo-controls";
import { signOutAction } from "@/app/(auth)/actions";

export function Topbar({
  organizationName,
  demoMode = true,
  demoData = false,
  canOpenInternal = false,
}: {
  organizationName: string;
  demoMode?: boolean;
  demoData?: boolean;
  canOpenInternal?: boolean;
}) {
  const path = usePathname();
  const query = useSearchParams();
  const example = query.get("view") === "example" && !query.get("workflow");
  const workflow = path.startsWith("/workflows/") ? path.split("/")[2] : query.get("workflow");
  const title = path === "/documents" ? "Files" : path === "/help" ? "Get help" : path.split("/")[1]?.replaceAll("-", " ");
  return (
    <header className="topbar">
      <div className="breadcrumbs">
        <span>{organizationName}</span>
        <span className="breadcrumb-separator">/</span>
        <strong>{title?.charAt(0).toUpperCase() + title.slice(1)}</strong>
      </div>
      <div className="topbar-actions">{!demoMode && <Indicator/>}
        {!demoMode && !example && (["/overview", "/workflows", "/activity", "/impact", "/impact/records"].includes(path) || path.startsWith("/workflows/")) && <WorkflowRealtime enabled workflow={workflow} />}
        {demoMode && (
          <>
            <span className="demo-label">Demo workspace</span>
            <DemoControls />
          </>
        )}
        {!demoMode && demoData && <span className="demo-label">Illustrative demo data</span>}
        {canOpenInternal && (
          <Link className="support-link" href="/portfolio">
            Open internal view <ArrowIcon size={15} />
          </Link>
        )}
        {!demoMode && (
          <>
            <Link className="support-link" href="/account">
              Account
            </Link>
            <form action={signOutAction}>
              <button className="support-link" type="submit">
                Sign out
              </button>
            </form>
          </>
        )}
      </div>
    </header>
  );
}
