"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowIcon, ChevronIcon } from "@/components/layout/icons";
import "./work-guide.css";
import type {
  ClientOperationalModel,
  ProcessConstraint,
  ProcessStep,
} from "@/lib/operational-model/types";

const stepLabels: Record<ProcessStep["stepType"], string> = {
  input: "What comes in",
  process: "Work",
  decision: "Decision",
  action: "Action",
  output: "Result",
};
const method = {
  manual: "Done by a person",
  assisted: "A person uses a tool",
  automated: "Automatic",
};
const frequency = {
  rare: "Rarely",
  occasional: "Sometimes",
  frequent: "Often",
  continuous: "All the time",
};
const issueStatus = {
  open: "Open",
  investigating: "Under review",
  planned: "Change planned",
  resolved: "Resolved",
};
const processStatus = {
  draft: "Draft",
  active: "Active",
  paused: "Paused",
  retired: "Retired",
};

function duration(minutes: number | null) {
  if (minutes === null) return "Not measured";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remainder = Number((minutes % 60).toFixed(2));
  return remainder === 0 ? `${hours} hr` : `${hours} hr ${remainder} min`;
}

function constraintsForProcess(
  model: ClientOperationalModel,
  processId: string,
): ProcessConstraint[] {
  const stepIds = new Set(
    model.steps
      .filter((step) => step.processId === processId)
      .map((step) => step.id),
  );
  const systemIds = new Set([
    ...model.processSystems
      .filter((link) => link.processId === processId)
      .map((link) => link.systemId),
    ...model.stepSystems
      .filter((link) => stepIds.has(link.stepId))
      .map((link) => link.systemId),
  ]);
  return model.constraints.filter(
    (constraint) =>
      constraint.processId === processId ||
      (constraint.stepId !== null && stepIds.has(constraint.stepId)) ||
      (constraint.processId === null &&
        constraint.stepId === null &&
        constraint.systemId !== null &&
        systemIds.has(constraint.systemId)),
  );
}

export function OperationsWorkspace({
  model,
  demoMode,
}: {
  model: ClientOperationalModel;
  demoMode: boolean;
}) {
  const [selection, setSelection] = useState<string | null>(null);
  const selectedProcess =
    model.processes.find((p) => p.id === selection) ??
    (demoMode ? model.processes.find((p) => p.id === "order-handoff") : null) ??
    model.processes[0];
  if (!selectedProcess)
    return (
      <main className="dash work-guide">
        <header className="dash-head">
          <h1>How work gets done</h1>
        </header>
        <section className="work-welcome">
          <h2>Start with one everyday task</h2>
          <p>
            Think of the last time someone had to chase an answer or enter the
            same information twice. What happened?
          </p>
          <p>
            Tell us about it in our next conversation. We’ll write down the
            steps and share them here for you to check.
          </p>
          <a className="plan-link" href="/overview?view=engagement">
            Your plan <ArrowIcon size={16} />
          </a>
        </section>
      </main>
    );
  const selectedProcessId = selectedProcess.id;
  const selectedSteps = model.steps
    .filter((step) => step.processId === selectedProcessId)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const stepIds = new Set(selectedSteps.map((step) => step.id));
  const selectedConstraints = constraintsForProcess(model, selectedProcessId);
  const area = model.areas.find(
    (item) => item.id === selectedProcess?.operationalAreaId,
  );
  const teamName = (id: string | null) =>
    model.teams.find((team) => team.id === id)?.name ??
    (id ? "Assigned member" : "Not assigned");
  const personName = (membershipId: string | null) =>
    model.people.find((person) => person.membershipId === membershipId)
      ?.displayName;
  const stepName = (id: string | null) =>
    model.steps.find((step) => step.id === id)?.name ?? "Outside this map";
  const processName = (id: string) =>
    model.processes.find((process) => process.id === id)?.name ??
    "Related process";
  const systems = [
    ...new Set([
      ...model.processSystems
        .filter((item) => item.processId === selectedProcessId)
        .map((item) => item.systemId),
      ...model.stepSystems
        .filter((item) => stepIds.has(item.stepId))
        .map((item) => item.systemId),
    ]),
  ]
    .map((id) => model.systems.find((system) => system.id === id)?.name)
    .filter((name): name is string => Boolean(name));
  const dataLinks = model.stepData.filter((item) => stepIds.has(item.stepId));
  const dataNames = (direction: "input" | "output") => [
    ...new Set(
      dataLinks
        .filter((item) => item.direction === direction)
        .map(
          (item) =>
            model.dataAssets.find((asset) => asset.id === item.dataAssetId)
              ?.name,
        )
        .filter((name): name is string => Boolean(name)),
    ),
  ];
  const participants = [
    ...new Set(
      selectedSteps
        .map(
          (step) =>
            personName(step.ownerMembershipId) ??
            (step.ownerTeamId
              ? teamName(step.ownerTeamId)
              : step.ownerMembershipId
                ? "Assigned member"
                : null),
        )
        .filter((label): label is string => Boolean(label)),
    ),
  ];
  const handoffs = model.handoffs.filter(
    (item) =>
      (item.sourceStepId && stepIds.has(item.sourceStepId)) ||
      (item.destinationStepId && stepIds.has(item.destinationStepId)),
  );
  const dependencies = model.processDependencies.filter(
    (item) =>
      item.upstreamProcessId === selectedProcessId ||
      item.downstreamProcessId === selectedProcessId,
  );
  const stepDependencies = model.stepDependencies.filter(
    (item) =>
      (item.upstreamStepId && stepIds.has(item.upstreamStepId)) ||
      (item.downstreamStepId && stepIds.has(item.downstreamStepId)),
  );
  const metrics = model.metrics.filter(
    (item) => item.processId === selectedProcessId,
  );
  const owner =
    personName(selectedProcess.ownerMembershipId) ??
    (selectedProcess.ownerTeamId
      ? teamName(selectedProcess.ownerTeamId)
      : null);
  const facts = [
    ["Who’s responsible", owner],
    ["Who’s involved", participants.join(", ")],
    ["Tools used", systems.join(", ")],
    ["Information needed", dataNames("input").join(", ")],
    ["Information created", dataNames("output").join(", ")],
    [
      "Steps done by hand",
      selectedSteps.length
        ? selectedSteps.filter((s) => s.automationMode === "manual").length +
          " of " +
          selectedSteps.length
        : null,
    ],
    [
      "Needs approval",
      selectedSteps
        .filter((s) => s.approvalRequired)
        .map((s) => s.name)
        .join(", "),
    ],
  ].filter(([, value]) => value);
  const related = dependencies.map((d) =>
    processName(
      d.upstreamProcessId === selectedProcessId
        ? d.downstreamProcessId
        : d.upstreamProcessId,
    ),
  );
  const hasConnections =
    handoffs.length + related.length + stepDependencies.length > 0;
  const groups = model.areas.map((a) => ({
    id: a.id,
    name: a.name,
    items: model.processes
      .filter((p) => p.operationalAreaId === a.id)
      .sort((a, b) => a.sortOrder - b.sortOrder),
  }));
  groups.push({
    id: "other",
    name: "Other",
    items: model.processes.filter(
      (p) => !model.areas.some((a) => a.id === p.operationalAreaId),
    ),
  });
  return (
    <main className="dash work-guide">
      <header className="dash-head">
        <div>
          <h1>How work gets done</h1>
          <p>
            {demoMode && "Demo · "}Check the steps against a typical day on your
            team.
          </p>
        </div>
        {model.processes.length > 1 && (
          <label className="work-choice">
            Choose a task
            <select
              value={selectedProcessId}
              onChange={(event) => setSelection(event.target.value)}
            >
              {groups
                .filter((g) => g.items.length)
                .map((g) => (
                  <optgroup label={g.name} key={g.id}>
                    {g.items.map((p) => (
                      <option value={p.id} key={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
            </select>
          </label>
        )}
      </header>
      <div key={selectedProcessId} className="work-columns">
        <section aria-labelledby="work-name">
          <div aria-live="polite" aria-atomic="true">
            <p className="work-area">
              {[
                area?.name,
                selectedProcess.status !== "active" &&
                  processStatus[selectedProcess.status],
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <h2 id="work-name">{selectedProcess.name}</h2>
          </div>
          {selectedProcess.description && <p>{selectedProcess.description}</p>}
          {selectedProcess.triggerDescription && (
            <p className="work-boundary">
              <strong>Starts when</strong>
              {selectedProcess.triggerDescription}
            </p>
          )}
          {selectedSteps.length > 0 ? (
            <ol className="work-list">
              {selectedSteps.map((step) => (
                <li key={step.id}>
                  <details>
                    <summary>
                      <span>
                        {step.name}
                        {step.approvalRequired && <small>Needs approval</small>}
                      </span>
                      <ChevronIcon size={17} />
                    </summary>
                    <div>
                      {step.description && <p>{step.description}</p>}
                      <p>
                        {stepLabels[step.stepType]} ·{" "}
                        {method[step.automationMode]}
                      </p>
                      {step.decisionCriteria && <p>{step.decisionCriteria}</p>}
                      {step.actualDurationMinutes !== null && (
                        <p>
                          Time taken · {duration(step.actualDurationMinutes)}
                        </p>
                      )}
                      {step.expectedDurationMinutes !== null && (
                        <p>
                          Expected time ·{" "}
                          {duration(step.expectedDurationMinutes)}
                        </p>
                      )}
                    </div>
                  </details>
                </li>
              ))}
            </ol>
          ) : (
            <p>
              We’ll add the steps here once we’ve walked through the task
              together.
            </p>
          )}
          {selectedProcess.expectedOutput && (
            <p className="work-boundary">
              <strong>Result</strong>
              {selectedProcess.expectedOutput}
            </p>
          )}
          {selectedProcess.downstreamEffect && (
            <p className="work-boundary">
              <strong>What happens next</strong>
              {selectedProcess.downstreamEffect}
            </p>
          )}
        </section>
        <aside aria-label="Findings and details">
          {!!selectedConstraints.length && (
            <section className="work-findings">
              <h2>What we found</h2>
              {selectedConstraints.map((item) => (
                <Finding
                  key={item.id}
                  issue={item}
                  model={model}
                  step={item.stepId ? stepName(item.stepId) : null}
                />
              ))}
            </section>
          )}
          {facts.length > 0 && (
            <details className="work-extra">
              <summary>
                People and tools <ChevronIcon size={17} />
              </summary>
              <dl>
                {facts.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </details>
          )}
          {hasConnections && (
            <details className="work-extra">
              <summary>
                How tasks connect <ChevronIcon size={17} />
              </summary>
              {handoffs.map((h) => (
                <div key={h.id}>
                  <strong>{h.informationTransferred}</strong>
                  <p>
                    {h.sourceTeamId
                      ? teamName(h.sourceTeamId)
                      : stepName(h.sourceStepId)}{" "}
                    →{" "}
                    {h.destinationTeamId
                      ? teamName(h.destinationTeamId)
                      : stepName(h.destinationStepId)}
                  </p>
                  {h.handoffMethod && <p>{h.handoffMethod}</p>}
                  {h.delayMinutes !== null && (
                    <p>Delay · {duration(h.delayMinutes)}</p>
                  )}
                  {h.failureRatePercent !== null && (
                    <p>Failure rate · {h.failureRatePercent}%</p>
                  )}
                </div>
              ))}
              {related.length > 0 && <p>Related work · {related.join(", ")}</p>}
              {stepDependencies.map((d) => (
                <p key={d.id}>
                  {stepName(d.upstreamStepId)} → {stepName(d.downstreamStepId)}
                </p>
              ))}
            </details>
          )}
          {metrics.length > 0 && (
            <details className="work-extra">
              <summary>
                What we measure <ChevronIcon size={17} />
              </summary>
              {metrics.map((m) => (
                <div key={m.id}>
                  <strong>{m.name}</strong>
                  <p>
                    {m.actualValue === null
                      ? "Awaiting a measurement"
                      : m.actualValue + " " + m.unit}
                  </p>
                  {m.targetValue !== null && (
                    <p>
                      Goal · {m.targetValue} {m.unit}
                    </p>
                  )}
                </div>
              ))}
            </details>
          )}
          <Link className="plan-link" href="/activity">
            Recent activity <ArrowIcon size={16} />
          </Link>
        </aside>
      </div>
    </main>
  );
}

function Finding({
  issue,
  model,
  step,
}: {
  issue: ProcessConstraint;
  model: ClientOperationalModel;
  step: string | null;
}) {
  const shared = model.publications.find((p) => p.constraintId === issue.id);
  const idea = model.opportunitySummaries.find(
    (o) => o.id === shared?.opportunitySummaryId,
  );
  const improvement = model.improvements.find(
    (i) => i.id === shared?.initiativeId,
  );
  return (
    <details>
      <summary>
        <span>
          {issue.issueDescription}
          <small>
            {issueStatus[issue.status]}
            {shared?.measuredDelayMinutes != null &&
              " · " + duration(shared.measuredDelayMinutes) + " delay"}
          </small>
        </span>
        <ChevronIcon size={17} />
      </summary>
      <dl>
        {step && (
          <div>
            <dt>Where</dt>
            <dd>{step}</dd>
          </div>
        )}
        {shared?.rootCauseSummary && (
          <div>
            <dt>Why it happens</dt>
            <dd>{shared.rootCauseSummary}</dd>
          </div>
        )}
        {shared?.businessConsequenceSummary && (
          <div>
            <dt>What it affects</dt>
            <dd>{shared.businessConsequenceSummary}</dd>
          </div>
        )}
        <div>
          <dt>How often</dt>
          <dd>{frequency[issue.frequency]}</dd>
        </div>
        <div>
          <dt>How serious</dt>
          <dd>{issue.severity}</dd>
        </div>
        {idea && (
          <div>
            <dt>Possible change</dt>
            <dd>{idea.title}</dd>
          </div>
        )}
        {improvement && (
          <div>
            <dt>Improvement</dt>
            <dd>
              <Link
                className="plan-link"
                href={"/improvements?id=" + encodeURIComponent(improvement.id)}
              >
                {improvement.title} →
              </Link>
            </dd>
          </div>
        )}
      </dl>
    </details>
  );
}
