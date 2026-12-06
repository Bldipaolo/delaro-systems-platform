import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { responseDurations } from "../lib/incidents/metrics.ts";

test("incident response durations remain distinct and never infer missing milestones",()=>{
  const result=responseDurations({detectedAt:"2026-12-05T10:00:00Z",acknowledgedAt:"2026-12-05T10:07:00Z",investigationStartedAt:"2026-12-05T10:12:00Z",mitigatedAt:null,resolvedAt:"2026-12-05T11:00:00Z",closedAt:null});
  assert.deepEqual(result,{acknowledge:7,investigate:12,mitigate:null,resolve:60,close:null});
});

test("client incident loader reads only publication projections",()=>{
  const source=readFileSync(new URL("../lib/data/incidents.ts",import.meta.url),"utf8");
  const clientSection=source.slice(source.indexOf("export async function getClientIncidents"));
  assert.match(clientSection,/from\("client_incidents"\)/);
  assert.doesNotMatch(clientSection,/from\("incident_internal_details"\)|from\("incident_notes"\)|from\("incident_post_incident_reviews"\)/);
});

test("incident layouts preserve narrow-screen controls and runbook readability",()=>{
  const css=readFileSync(new URL("../app/globals.css",import.meta.url),"utf8");
  assert.match(css,/@media\(max-width:720px\).*incident-inline-form/s);
  assert.match(css,/incident-runbook li\{display:grid/);
});
