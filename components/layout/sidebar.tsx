"use client";

import { Wordmark, Horizon } from "./identity";
import { usePathname, useSearchParams, useParams } from "next/navigation";
import Link from "next/link";
import {
  MapIcon,
  HelpIcon,
  FolderIcon,
  DecisionIcon,
  InitiativeIcon,
  CloseIcon,
  DocumentIcon,
  PrivacyIcon,
  MenuIcon,
  OperationsIcon,
  OverviewIcon,
  PerformanceIcon,
  ReviewIcon,
} from "./icons";
import { useMobileNavigation } from "./use-mobile-navigation";

const navigation = [
  {
    label: "Workspace",
    items: [
      { label: "Overview", href: "/overview", icon: OverviewIcon },
      { label: "Workflows", href: "/workflows", icon: OperationsIcon },
      { label: "Impact", href: "/impact", icon: PerformanceIcon },
      { label: "Activity", href: "/activity", icon: ReviewIcon },
    ],
  },
  {
    label: "Working together",
    items: [
      { label: "How work gets done", href: "/operations", icon: MapIcon },
      { label: "Improvements", href: "/improvements", icon: InitiativeIcon },
      { label: "Decisions", href: "/decisions", icon: DecisionIcon },
      { label: "Files", href: "/documents", icon: FolderIcon },
    ],
  },
  {
    label: "Support",
    items: [
      { label: "Get help", href: "/help", icon: HelpIcon },
      { label: "Legal center", href: "/account/legal", icon: DocumentIcon },
      { label: "Privacy notice", href: "/legal", icon: PrivacyIcon },
    ],
  },
] as const;

export function Sidebar({
  organizationName,
  userName,
  userRole,
  hasAccount,
}: {
  organizationName: string;
  userName: string;
  userRole: string;
  hasAccount: boolean;
}) {
  const { open, setOpen, panelRef, triggerRef } = useMobileNavigation();
  const pathname = usePathname();
  const { workflowId } = useParams();
  const search = useSearchParams();
  const workflow =
    typeof workflowId === "string" ? workflowId : search.get("workflow");
  const destination = (href: string) =>
    workflow && (href === "/impact" || href === "/activity")
      ? href + "?workflow=" + encodeURIComponent(workflow)
      : href;
  const organizationInitial =
    organizationName.trim().charAt(0).toUpperCase() || "D";
  const userInitials = userName
    .split(/\s+/)
    .map((part) => part.charAt(0))
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <>
      <button
        ref={triggerRef}
        className="mobile-menu"
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-controls="client-navigation"
        aria-label="Open navigation"
      >
        <MenuIcon size={18} />
        <span>Menu</span>
      </button>
      {open && (
        <button
          className="mobile-nav-backdrop"
          type="button"
          tabIndex={-1}
          aria-label="Close navigation"
          onClick={() => setOpen(false)}
        />
      )}
      <aside
        ref={panelRef}
        className={`sidebar ${open ? "sidebar-open" : ""}`}
        id="client-navigation"
        role={open ? "dialog" : undefined}
        aria-modal={open || undefined}
        aria-label={open ? "Client navigation" : undefined}
      >
        <button
          className="mobile-nav-close"
          type="button"
          aria-label="Close navigation"
          onClick={() => setOpen(false)}
        >
          <CloseIcon size={19} />
        </button>
        <Wordmark />
        <div className="organization-switcher">
          <span className="organization-avatar">{organizationInitial}</span>
          <span className="organization-name">
            <strong>{organizationName}</strong>
            <small>Client workspace</small>
          </span>
        </div>
        <nav aria-label="Client navigation">
          {navigation.map((group) => (
            <div
              className="client-nav-group"
              role="group"
              aria-label={group.label}
              key={group.label}
            >
              <div className="nav-section-label">
                {group.label.toUpperCase()}
              </div>
              {group.items
                .filter(({ href }) => hasAccount || href !== "/account/legal")
                .map(({ label, href, icon: Icon }) => (
                  <Link
                    key={label}
                    prefetch={false}
                    href={destination(href)}
                    aria-current={
                      pathname === href || pathname.startsWith(`${href}/`)
                        ? "page"
                        : undefined
                    }
                    className={`nav-link ${pathname === href || pathname.startsWith(`${href}/`) ? "nav-link-active" : ""}`}
                    onClick={() => setOpen(false)}
                  >
                    <Icon size={19} />
                    <span>{label}</span>
                  </Link>
                ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <Horizon />
          <p>
            Map the work.
            <br />
            Improve the system.
          </p>
          <div className="user-row">
            <span className="user-avatar">{userInitials}</span>
            <span>
              <strong>{userName}</strong>
              <small>{userRole}</small>
            </span>
          </div>
        </div>
      </aside>
    </>
  );
}
