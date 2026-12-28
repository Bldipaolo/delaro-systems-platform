# Monthly executive reports

Open **Working together → Reports**. The default is the last completed UTC calendar month. Select the current month for a partial report, or another of the last 12 months. The dashboard and PDF are built automatically when opened. No publishing step, email job or stored PDF is involved. Save the downloaded file if you need a fixed copy. Changes in visibility, corrections and rate updates can change a later export.

## Sources and access

- Both routes use the signed-in member’s active organization, existing legal checks, Supabase session and client visibility rules. An internal user viewing Reports gets the client projection. No request parameter selects a tenant.
- The report counts runs by the UTC date of the latest event, consistent with Overview. It lists only currently shared workflows with activity in the selected month. Older than the 90-day daily breakdown, the server reads the month in ordered pages of 500 executions and matches them to visible workflows. No event payload enters a report.
- Success is successes divided by successes plus failures. Other statuses count toward volume and published per-run estimates. The report uses the current rates for the historical period. Gross time estimates assume the tasks are distinct. They do not prove net staffing reductions or cash savings.
- Verified results come from the existing client analytics projection of approved models and verified realizations with verified evidence. Values are assigned to the month of the period end and grouped by category and currency. Estimates never enter those figures.
- Issues use client-facing incident titles and the dates opened or resolved. Dismissed records are excluded. Counts may differ because an issue can cross months. Improvements use actual deployment dates for published implementations with visible parent improvements. Suggested next steps come from these records and run outcomes. They do not trigger any action.
- The export is private and uncached. It includes the organization name and client-facing workflow, issue and deployment names. Treat downloaded copies as confidential. Demo exports identify themselves on every page. Embedded Latin fonts are static instances of the website’s Inter and Manrope with their licenses in lib/reports/fonts. Verify names in other scripts before distribution.

## Checks

Run `npm ci`, `npm run typecheck`, `npm test` and `npm run build`. Test with two disposable organizations, including a month with more than 500 archived runs. Compare both browser and PDF totals. Check suspended access and ensure another organization’s name and workflows are absent. No migration or new environment variable is needed.
