import Link from "next/link";
import { engagementIndex, plan } from "@/lib/operating/engagement";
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
          <h1>Engagement plan</h1>
          <p>{organization}</p>
        </div>
        <Link
          className="plan-link"
          href={"/overview?view=performance&range=" + range}
        >
          View performance <ArrowIcon size={16} />
        </Link>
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
              ? "Current stage · " + (index + 1) + " of " + plan.length
              : "Engagement"}
          </p>
          <h2 id="focus-title">{current?.name ?? "Stage pending"}</h2>
          <p>
            {current?.purpose ?? "Your Delaro lead will confirm the next step."}
          </p>
          <div className="plan-track" aria-hidden="true">
            {plan.map((step, i) => (
              <span key={step.name} data-current={index === i} />
            ))}
          </div>
          {current && (
            <>
              <h3>What Delaro does</h3>
              <p>{current.delaro}</p>
              <h3>How to prepare</h3>
              <p>{current.client}</p>
              <Link href={current.href} className="plan-link">
                {current.link} <ArrowIcon size={16} />
              </Link>
            </>
          )}
        </section>
        <aside className="plan-inbox" aria-labelledby="plan-action">
          <h2 id="plan-action" tabIndex={-1}>
            {readOnly ? "Your access" : "Needs your input"}
          </h2>
          {readOnly ? (
            <p>
              You can review the engagement and team decisions. Your account has
              read-only access.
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
                      {item.dueDate
                        ? "Due " + dateLabel(item.dueDate)
                        : "No due date"}{" "}
                      · {item.canRespond ? "Review request" : "View discussion"}
                    </small>
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p>
              No decisions are waiting for you. When your team requests a
              response, you’ll see it here.
            </p>
          )}
          <Link className="plan-link" href="/decisions">
            View all decisions <ArrowIcon size={16} />
          </Link>
          <div className="plan-resources">
            <h3>Useful links</h3>
            {current?.href !== "/documents" && (
              <Link href="/documents">
                Shared files <ArrowIcon size={16} />
              </Link>
            )}
            <Link href="/help">
              Using your workspace <ArrowIcon size={16} />
            </Link>
          </div>
        </aside>
      </div>
      <section className="plan-phases" aria-labelledby="plan-stages">
        <h2 id="plan-stages">All stages</h2>
        {plan.map((step, i) => (
          <details key={step.name} name="stages">
            <summary aria-current={i === index ? "step" : undefined}>
              <span className="step-number">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span>{step.name}</span>
              {i === index && <small>Current</small>}
              <ChevronIcon size={18} />
            </summary>
            <div>
              <p>{step.delaro}</p>
              <p>{step.client}</p>
              <Link className="plan-link" href={step.href}>
                {step.link} <ArrowIcon size={16} />
              </Link>
            </div>
          </details>
        ))}
      </section>
    </main>
  );
}
