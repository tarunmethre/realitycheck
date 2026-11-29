# Troubleshooting

## pnpm command not found

If cloning succeeded but Bash reports `pnpm: command not found`, stay in the cloned `realitycheck` directory. Check `node --version` and `npm --version`. Use a supported Node.js LTS release at version 22.12 or later. If `npm` or `npx` is missing, install Node.js with npm first.

On an existing checkout, pull the latest changes first:

```sh
git pull --ff-only
npm run setup
```

Then run a scan or launch the dashboard through npm:

```sh
npm run realitycheck -- scan "/path/to/your/project"
npm run realitycheck -- dashboard --root "/path/to/your/project"
```

Run both commands from the RealityCheck checkout. Replace the example path with your project's path. For the dashboard, open the printed URL, select **New audit**, enter `.` to scan the directory passed to `--root`, and select **Run static audit**.

If the CLI or dashboard build is missing, rerun `npm run setup`. The initial setup downloads the pinned pnpm version through npm.

## Other issues

- **Dashboard build missing** — run `pnpm build` at the checkout root. Use `--port 4180` if the default port is occupied.
- **Directory refused** — pass a relative path within the directory authorized by `--root`. Symlinked scan paths are refused.
- **No installed browser** — run `pnpm exec playwright install chromium` before the browser suite.
- **Invalid report** — import the original version 1 JSON output directly from the built CLI so pnpm script banners are absent.
- **Unexpected finding** — review `explain`, report the rule ID and share a sanitized minimal example.
- **No test results** — inspect the runner status in the dashboard. A process failure without a structured report stays an execution error.
