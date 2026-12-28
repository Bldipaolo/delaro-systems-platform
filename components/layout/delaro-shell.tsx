"use client";
import { Indicator } from "@/components/support/indicator";

import {Wordmark,Horizon} from "./identity";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { HelpIcon, ArrowIcon, CloseIcon, InitiativeIcon, MenuIcon, OperationsIcon, OverviewIcon, PerformanceIcon, ReviewIcon, DocumentIcon } from "@/components/layout/icons";
import { DemoControls } from "@/components/layout/demo-controls";
import { signOutAction } from "@/app/(auth)/actions";
import { useMobileNavigation } from "@/components/layout/use-mobile-navigation";

type InternalLink = readonly [string, string, (props: { size?: number }) => React.ReactNode];
const sections: { title: string; links: InternalLink[] }[] = [
  { title:"Workspace", links:[["Portfolio","/portfolio",OverviewIcon],["Clients","/clients",OverviewIcon],["Workflows","/internal/fleet",OperationsIcon],["Measurement & value","/internal/results",PerformanceIcon],["Issues","/internal/issues",ReviewIcon],["Data sources","/internal/data-sources",DocumentIcon],["Support","/internal/support",HelpIcon],["Governance","/internal/governance",ReviewIcon]] },
];

export function DelaroShell({ children, demoMode, name, role, organization }: Readonly<{ children: React.ReactNode; demoMode: boolean; name:string; role:string; organization:string }>) {
  const pathname = usePathname();
  const { open, setOpen, panelRef, triggerRef } = useMobileNavigation();
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`) ||
    (href === "/internal/fleet" && (pathname === "/internal/workflows" || pathname.startsWith("/internal/workflows/"))) ||
    (href === "/internal/results" && ["/measurement","/internal/evidence","/internal/value-realization"].includes(pathname)) ||
    (href === "/internal/issues" && (pathname.startsWith("/internal/incidents") || pathname === "/internal/exceptions"));
  const current = sections.flatMap((section) => section.links).find(([, href]) => isActive(href))?.[0] ?? "Internal workspace";
  return <div className="portal-shell"><button ref={triggerRef} className="mobile-menu" type="button" aria-expanded={open} aria-controls="delaro-navigation" aria-label="Open navigation" onClick={() => setOpen(true)}><MenuIcon size={18}/><span>Menu</span></button>{open && <button className="mobile-nav-backdrop" type="button" tabIndex={-1} aria-label="Close navigation" onClick={() => setOpen(false)}/>}<aside ref={panelRef} className={`internal-sidebar ${open ? "sidebar-open" : ""}`} id="delaro-navigation" role={open ? "dialog" : undefined} aria-modal={open || undefined} aria-label={open ? "Delaro navigation" : undefined}><button className="mobile-nav-close" type="button" aria-label="Close navigation" onClick={() => setOpen(false)}><CloseIcon size={19}/></button><Wordmark/><div className="organization-switcher"><span className="organization-avatar">{organization[0]}</span><span className="organization-name"><strong>{organization}</strong><small>Internal workspace</small></span></div><nav aria-label="Delaro navigation">{sections.map((section) => <div className="internal-nav-group" key={section.title}><div className="nav-section-label">{section.title.toUpperCase()}</div>{section.links.filter(([,href])=>!demoMode || href!=="/internal/support").map(([label, href, Icon]) => <Link href={href} key={href} onClick={() => setOpen(false)} aria-current={isActive(href) ? "page" : undefined} className={`internal-nav-link ${isActive(href) ? "internal-nav-active" : ""}`}><Icon size={16}/>{label}</Link>)}</div>)}</nav><div className="internal-sidebar-footer"><Horizon/><p>Map the work.<br/>Improve the system.</p><div className="user-row"><span className="user-avatar">{name.split(" ").slice(0,2).map(n=>n[0]).join("").toUpperCase()}</span><span><strong>{name}</strong><small>{role}</small></span></div></div></aside><div className="portal-main"><header className="topbar"><div className="breadcrumbs"><span>Delaro internal</span><span className="breadcrumb-separator">/</span><strong>{current}</strong></div><div className="topbar-actions">{!demoMode && <Indicator internal/>}{demoMode&&<span className="demo-label">Demo</span>}{demoMode && <DemoControls/>}<Link className="internal-connect-action" href="/internal/workflows#connect-workflow">Connect workflow <ArrowIcon size={15}/></Link><Link className="support-link" href="/overview">Open client view <ArrowIcon size={15}/></Link>{!demoMode && <><Link className="support-link" href="/account">Account</Link><form action={signOutAction}><button className="support-link" type="submit">Sign out</button></form></>}</div></header>{children}</div></div>;
}
