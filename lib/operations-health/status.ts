// Never forward provider responses, client activity or configuration values.
export function readiness(
  auth: boolean,
  database: unknown,
  emailConfigured: boolean,
) {
  const flags = database as Record<string, unknown> | null;
  const problems: string[] = [];
  if (!auth) problems.push("auth_unavailable");
  if (
    typeof flags?.scan_backlog !== "boolean" ||
    typeof flags?.reporting_gap !== "boolean"
  ) {
    problems.push("database_unavailable");
  } else {
    if (flags.scan_backlog) problems.push("scan_backlog");
    if (flags.reporting_gap) problems.push("reporting_gap");
  }
  if (!emailConfigured) problems.push("incident_email_unconfigured");
  return { ok: problems.length === 0, problems };
}
