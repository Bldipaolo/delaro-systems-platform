import test from "node:test";
import assert from "node:assert/strict";
import { readiness } from "../lib/operations-health/status.ts";
import { isUnauthenticatedServerEndpoint } from "../lib/auth/public-routes.ts";
import nextConfig from "../next.config.mjs";

test("readiness requires explicit healthy responses and omits raw provider details", () => {
  assert.deepEqual(
    readiness(true, { scan_backlog: false, reporting_gap: false }, true),
    { ok: true, problems: [] },
  );
  assert.deepEqual(
    readiness(false, { message: "private detail" }, false).problems,
    ["auth_unavailable", "database_unavailable", "incident_email_unconfigured"],
  );
  assert.deepEqual(
    readiness(true, { scan_backlog: true, reporting_gap: true }, true).problems,
    ["scan_backlog", "reporting_gap"],
  );
  assert.equal(isUnauthenticatedServerEndpoint("/api/health"), true);
  assert.equal(isUnauthenticatedServerEndpoint("/api/health/private"), false);
});

test("portal pages prohibit framing, MIME guessing and referrer disclosure", async () => {
  const rule = (await nextConfig.headers()).find((r) => r.source === "/:path*");
  const values = Object.fromEntries(rule.headers.map((h) => [h.key, h.value]));
  assert.equal(values["X-Frame-Options"], "DENY");
  assert.equal(values["X-Content-Type-Options"], "nosniff");
  assert.equal(values["Referrer-Policy"], "no-referrer");
  assert.match(values["Content-Security-Policy"], /frame-ancestors 'none'/);
});
