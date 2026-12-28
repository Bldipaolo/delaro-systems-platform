import Link from "next/link";
import { ArrowIcon } from "@/components/layout/icons";
import { isSupabaseConfigured } from "@/lib/auth/context";

export default function HelpPage() {
  const signedIn = isSupabaseConfigured();
  const topics = [
    [
      "Where do we start?",
      "Check your current stage, what Delaro is working on and how to prepare for your next conversation.",
      "Engagement plan",
      "/overview?view=engagement",
    ],
    [
      "How do I ask about a proposal?",
      "Open the decision and choose Discuss to ask a question. Only an assigned approver can submit an approval.",
      "Decisions",
      "/decisions",
    ],
    [
      "Where are our shared materials?",
      "Find plans and documents in Files. New uploads stay unavailable while they wait for a security scan.",
      "Files",
      "/documents",
    ],
    [
      "A workflow looks out of date",
      "Check its latest activity. A gap in reporting can also mean no work came in. If a run is missing, tell your Delaro contact the workflow name and time.",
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
            Find your way around the workspace. For access changes, contact your
            organization’s administrator.
          </p>
        </div>
      </header>
      <section aria-label="Common questions">
        {topics.map(([question, answer, label, href]) => (
          <article key={href}>
            <div>
              <h2>{question}</h2>
              <p>{answer}</p>
            </div>
            <Link className="plan-link" href={href}>
              {label} <ArrowIcon size={16} />
            </Link>
          </article>
        ))}
      </section>
    </main>
  );
}
