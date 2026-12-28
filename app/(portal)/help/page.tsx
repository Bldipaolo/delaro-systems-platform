import Link from "next/link";
import { ArrowIcon } from "@/components/layout/icons";
import { isSupabaseConfigured } from "@/lib/auth/context";

import { Desk } from "@/components/support/desk";
import type { Query } from "@/lib/support/data";

export default async function HelpPage({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const params = await searchParams;
  const signedIn = isSupabaseConfigured();
  const topics = [
    [
      "Can I share a monthly summary?",
      "Open Reports, choose a month and download a PDF for your team. The last full month opens automatically.",
      "Reports",
      "/reports",
    ],
    [
      "Where are our shared materials?",
      "Find plans and documents in Files. New uploads stay unavailable while they wait for a security scan.",
      "Files",
      "/documents",
    ],
    [
      "A workflow looks out of date",
      "Check its latest activity. A gap in reporting can also mean no work came in. If a run is missing, contact Delaro and include the time.",
      "Workflows",
      "/workflows",
    ],
    [
      "How are results calculated?",
      "Review the time or money attributed to each workflow. Estimates depend on agreed assumptions and can change as new runs arrive.",
      "Impact",
      "/impact",
    ],
    ...(signedIn
      ? [
          [
            "How do I raise a privacy concern?",
            "Send a private request or check a previous response in the Legal center. Leave out passwords and sensitive documents.",
            "Privacy requests",
            "/account/legal#requests",
          ],
        ]
      : []),
  ];
  return (
    <main className="dash client-help">
      <header className="dash-head">
        <div>
          <h1>Get help</h1>
          <p>
            {params.thread
              ? "Support conversation"
              : signedIn
                ? "Find an answer or contact Delaro. Replies appear in Notifications."
                : "Find your way around the workspace."}
          </p>
        </div>
      </header>
      <Desk params={params} />
      {!params.thread && (
        <section aria-label="Common questions">
          <h2>Common questions</h2>
          {topics.map(([question, answer, label, href]) => (
            <article key={href}>
              <div>
                <h2>{question}</h2>
                <p>{answer}</p>
              </div>
              <Link className="help-link" href={href}>
                {label} <ArrowIcon size={16} />
              </Link>
            </article>
          ))}
        </section>
      )}
    </main>
  );
}
