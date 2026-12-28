import Link from "next/link";
import {
  engagementGuidance,
  engagementIndex,
  plan,
} from "@/lib/operating/engagement";
import { needsAttention, type ClientDecision } from "@/lib/decisions/types";
import { ArrowIcon, ChevronIcon } from "@/components/layout/icons";

function dateLabel(date: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(date));
}

export function EngagementPlan({
  stage,
  organization,
  decisions,
  readOnly,
  range,
}: {
  stage: string;
  organization: string;
  decisions: ClientDecision[];
  readOnly: boolean;
  range: number;
}) {
  const index = engagementIndex(stage);
  const guidance = engagementGuidance(stage);
  const current = index === null ? null : plan[index];
  const requests = readOnly
    ? []
    : decisions
        .filter(needsAttention)
        .sort((a, b) =>
          (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"),
        );
  return (
    <main className="dash client-plan">
      <header className="dash-head">
        <div>
          <h1>Your plan</h1>
          <p>{organization}</p>
        </div>
        <a
          className="plan-link"
          href={"/overview?view=performance&range=" + range}
        >
          View dashboard <ArrowIcon size={16} />
        </a>
      </header>
      {requests.length > 0 && (
        <a className="plan-link plan-jump" href="#plan-action">
          {requests.length}{" "}
          {requests.length === 1 ? "request needs" : "requests need"} your input{" "}
          <ChevronIcon size={16} />
        </a>
      )}
      <div className="plan-grid">
        <section className="plan-focus" aria-labelledby="focus-title">
          <p className="plan-caption">
            {index !== null
              ? "Step " + (index + 1) + " of " + plan.length
              : "Your plan"}
          </p>
          <h2 id="focus-title">{current?.name ?? "Getting started"}</h2>
          <p>{guidance?.delaro ?? "We’ll confirm the next step with you."}</p>
          <div className="plan-track" aria-hidden="true">
            {plan.map((step, i) => (
              <span key={step.name} data-current={index === i} />
            ))}
          </div>
          {guidance && (
            <>
              <h3>For your next conversation</h3>
              <p>{guidance.client}</p>
              {guidance.href && (
                <Link href={guidance.href} className="plan-link">
                  {guidance.link} <ArrowIcon size={16} />
                </Link>
              )}
            </>
          )}
          {index !== null && plan[index + 1] && (
            <p className="plan-next">Next up · {plan[index + 1].name}</p>
          )}
        </section>
        <aside className="plan-inbox" aria-labelledby="plan-action">
          <h2 id="plan-action" tabIndex={-1}>
            {readOnly ? "Your access" : "Waiting for you"}
          </h2>
          {readOnly ? (
            <p>
              You can see your team’s decisions. Only assigned team members can
              respond.
            </p>
          ) : requests.length ? (
            <ul>
              {requests.slice(0, 3).map((item) => (
                <li key={item.id}>
                  <a
                    href={"/decisions#decision-" + encodeURIComponent(item.id)}
                  >
                    <span>{item.title}</span>
                    <small>
                      {item.dueDate && "Due " + dateLabel(item.dueDate) + " · "}
                      {item.canRespond ? "Review request" : "View discussion"}
                    </small>
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p>Nothing needs your approval or reply right now.</p>
          )}
          <Link className="plan-link" href="/decisions">
            All decisions <ArrowIcon size={16} />
          </Link>
        </aside>
      </div>
      <details className="plan-outline">
        <summary>
          How it works <ChevronIcon size={17} />
        </summary>
        <ol>
          {plan.map((step, i) => (
            <li key={step.name} aria-current={i === index ? "step" : undefined}>
              <strong>{step.name}</strong>
              <p>{step.summary}</p>
            </li>
          ))}
        </ol>
      </details>
    </main>
  );
}
