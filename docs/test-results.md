# Test results

The dashboard runs a fixed registry of RealityCheck unit and integration suites. Choose **Run all tests** or a suite. **Rerun failed** uses the prior report's failed or timed-out cases. **Cancel tests** stops the active run. Successful executions persist the latest report and the dashboard provides filtering, grouping, sorting, expandable case evidence and JSON export.

Pass rate divides passed cases by passed, failed and timed-out cases. Skipped and unverified cases are excluded from that denominator. Whole-run duration includes runner startup. Logs show runner summary lines, and failed assertions may include redacted diagnostics.

The **Application functionality** category shows the latest contract result with an assertion timeline. **RealityBench** provides detector fixture results on its own page. Neither RealityCheck unit tests nor browser checks establish behavior for an audited app.

Run the dashboard's Playwright browser suite separately with `pnpm test:e2e`.
