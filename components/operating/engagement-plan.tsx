import Link from "next/link";
import type { WorkspaceAnalytics } from "@/lib/operating/analytics";
import {
  engagementGuidance,
  engagementIndex,
  plan,
  showEngagement,
} from "@/lib/operating/engagement";
import { ArrowIcon, ChevronIcon } from "@/components/layout/icons";

export function EngagementPlan({
  stage,
  organization,
  data,
  range,
}: {
  stage: string;
  organization: string;
  data: WorkspaceAnalytics;
  range: number;
}) {
  const starting = showEngagement(data);
  const index = starting ? engagementIndex(stage) : null;
  const guidance = starting ? engagementGuidance(stage) : null;
  const current = index === null ? null : plan[index];
  const dashboard = "/overview?view=performance&range=" + range;
  const guide = "https://delaro-systems-website.vercel.app/onboarding#prepare";
  return (
    <main className="dash client-plan">
      <header className="dash-head">
        <div>
          <h1>Client onboarding</h1>
          <p>{organization}</p>
        </div>
        <Link className="plan-link" href={dashboard}>
          View dashboard <ArrowIcon size={16} />
        </Link>
      </header>
      <div className="plan-grid">
        <section className="plan-focus" aria-labelledby="focus-title">
          {starting ? (
            <>
              <p className="plan-caption">
                {index === null
                  ? "Welcome"
                  : "Step " + (index + 1) + " of " + plan.length}
              </p>
              <h2 id="focus-title">{current?.name ?? "Getting started"}</h2>
              <p>
                {guidance?.delaro ??
                  "Your Delaro contact will confirm the next step with you."}
              </p>
              {index !== null && (
                <div className="plan-track" aria-hidden="true">
                  {plan.map((step, i) => (
                    <span key={step.name} data-current={index === i} />
                  ))}
                </div>
              )}
              <h3>What you can do now</h3>
              <p>
                {guidance?.client ??
                  "Bring an example of a task you’d like to make easier."}
              </p>
              {guidance?.href ? (
                <Link href={guidance.href} className="plan-link">
                  {guidance.link} <ArrowIcon size={16} />
                </Link>
              ) : (
                <a href={guide} className="plan-link">
                  Prepare for our call <ArrowIcon size={16} />
                </a>
              )}
            </>
          ) : data.flows.length === 0 ? (
            <>
              <p className="plan-caption">Welcome to your workspace</p>
              <h2 id="focus-title">See your team’s results</h2>
              <p>
                Open your dashboard to review activity and results shared with
                your team.
              </p>
              <Link className="plan-link" href={dashboard}>
                Open overview <ArrowIcon size={16} />
              </Link>
            </>
          ) : (
            <>
              <p className="plan-caption">Welcome to your workspace</p>
              <h2 id="focus-title">Start with your team’s work</h2>
              <p>
                Open a workflow to see when it last ran and what happened. You
                can check each run or look at the results for your whole team.
              </p>
              <Link className="plan-link" href="/workflows">
                See workflows <ArrowIcon size={16} />
              </Link>
              <h3>How much time are we saving?</h3>
              <p>
                Impact shows time or money saved when there’s enough
                information. You can see how each estimate was calculated.
              </p>
              <Link className="plan-link" href="/impact">
                See impact <ArrowIcon size={16} />
              </Link>
            </>
          )}
        </section>
        <aside className="plan-inbox" aria-labelledby="team-heading">
          <h2 id="team-heading">Your workflows</h2>
          {data.flows.length ? (
            <ul>
              {data.flows.map((flow) => (
                <li key={flow.id}>
                  <Link href={"/workflows/" + encodeURIComponent(flow.id)}>
                    <span>{flow.name} →</span>
                    <small>
                      {flow.days.some((day) => day.runs > 0)
                        ? "View run history"
                        : flow.reported
                          ? "View reporting details"
                          : "No runs recorded yet"}
                    </small>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p>
              When Delaro shares a workflow with your team, it will appear here.
              You don’t need to set anything up.
            </p>
          )}
          <h3>Need a hand?</h3>
          <Link className="plan-link" href="/help">
            Get help <ArrowIcon size={16} />
          </Link>
        </aside>
      </div>
      <details className="plan-outline">
        <summary>
          How we’ll work together <ChevronIcon size={17} />
        </summary>
        <ol>
          {plan.map((step, i) => (
            <li key={step.name} aria-current={i === index ? "step" : undefined}>
              <strong>{step.name}</strong>
              <p>{step.summary}</p>
            </li>
          ))}
        </ol>
        <a className="plan-link" href={guide}>
          First call guide on Delaro’s website <ArrowIcon size={16} />
        </a>
      </details>
    </main>
  );
}
