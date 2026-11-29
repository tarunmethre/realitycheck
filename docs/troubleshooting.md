# Troubleshooting

- **Dashboard build missing** — run `pnpm build` at the checkout root. Use `--port 4180` if the default port is occupied.
- **Directory refused** — pass a relative path within the directory authorized by `--root`. Symlinked scan paths are refused.
- **No installed browser** — run `pnpm exec playwright install chromium` before the browser suite.
- **Invalid report** — import the original version 1 JSON output directly from the built CLI so pnpm script banners are absent.
- **Unexpected finding** — review `explain`, report the rule ID and share a sanitized minimal example.
- **No test results** — inspect the runner status in the dashboard. A process failure without a structured report stays an execution error.
