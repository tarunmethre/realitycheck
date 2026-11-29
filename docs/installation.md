# Installation

RealityCheck is distributed here as source. Install Node.js 22.12 or newer on an LTS line and pnpm 11.25.0. From the repository root, run `pnpm install --frozen-lockfile` and `pnpm build`.

If your terminal reports `pnpm: command not found`, see [Run pnpm through npx](troubleshooting.md#pnpm-command-not-found).

Use `pnpm realitycheck --help` to check the workspace CLI. Install the Chromium test browser with `pnpm exec playwright install chromium` only if you want to run the dashboard browser suite.

Continue with [getting started](getting-started.md). For testing package archives, use the [release checklist](releasing.md).
