# Dashboard

Launch `npm run realitycheck -- dashboard --root .` after building. The server listens on HTTP loopback. Select an existing directory relative to the authorized root and restrict audit scope by rules, severity or exclusion globs. Live progress counts analyzed and skipped files. An active scan can be cancelled while its worker is running.

If your terminal reports `pnpm: command not found`, follow the [npm setup and dashboard instructions](troubleshooting.md#pnpm-command-not-found).

Reports from local audits are persisted under the checkout's ignored `.realitycheck/` directory. Open a saved result in **Scan history** or compare two audits of the same path. Locations are the finding fingerprint, so moving code can change the comparison. Choose comparable rule and filter settings.

The import control accepts a version 1 JSON report up to 8 MB and loads it for the active browser session. Findings can export JSON. Saved audits can also export a portable standalone HTML document. Use [Runtime verification](runtime-verification.md) for passive audits and explicit browser contracts. Use [Test results](test-results.md) to run the repository's own test suites.

![The audit findings in dark mode at a mobile viewport](assets/dashboard-mobile.png)
