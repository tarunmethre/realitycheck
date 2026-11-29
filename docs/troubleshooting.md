# Troubleshooting

## pnpm command not found

If cloning succeeded but Bash reports `pnpm: command not found`, stay in the cloned `realitycheck` directory. Check `node --version` and `npm --version`. Use a supported Node.js LTS release at version 22.12 or later. If `npm` or `npx` is missing, install Node.js with npm first.

Run the pinned pnpm version through `npx`:

```sh
npx --yes pnpm@11.25.0 install --frozen-lockfile &&
npx --yes pnpm@11.25.0 build &&
npx --yes pnpm@11.25.0 realitycheck scan examples/broken-react-app
```

Replace `examples/broken-react-app` with the path to your project when ready. Quote paths that contain spaces. The first invocation downloads pnpm through npm, and `&&` stops the sequence if a step fails.

To open the dashboard after building, use:

```sh
npx --yes pnpm@11.25.0 realitycheck dashboard --root "/path/to/your/project"
```

Run the command from the RealityCheck checkout and replace the path with the project you want to audit. Open the local URL printed in the terminal. Select **New audit**, enter `.` to scan the directory passed to `--root`, and select **Run static audit**.

If the dashboard build is missing, run the install and build commands above, then retry.

## Other issues

- **Dashboard build missing** — run `pnpm build` at the checkout root. Use `--port 4180` if the default port is occupied.
- **Directory refused** — pass a relative path within the directory authorized by `--root`. Symlinked scan paths are refused.
- **No installed browser** — run `pnpm exec playwright install chromium` before the browser suite.
- **Invalid report** — import the original version 1 JSON output directly from the built CLI so pnpm script banners are absent.
- **Unexpected finding** — review `explain`, report the rule ID and share a sanitized minimal example.
- **No test results** — inspect the runner status in the dashboard. A process failure without a structured report stays an execution error.
