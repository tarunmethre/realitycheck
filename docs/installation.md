# Installation

RealityCheck is distributed as source. Use Node.js 22.12 or newer on a supported LTS release with npm. From the RealityCheck checkout, run:

```sh
npm run setup
npm run realitycheck -- --help
```

Setup uses `npx` to run the pinned pnpm version, install dependencies from the lockfile, and build the CLI and dashboard. If you already use pnpm 11.25.0, `pnpm install --frozen-lockfile` followed by `pnpm build` provides the same setup.

Install Chromium with `npx --yes pnpm@11.25.0 exec playwright install chromium` if you plan to run runtime checks or browser tests.

Continue with [getting started](getting-started.md), or see the [missing pnpm guide](troubleshooting.md#pnpm-command-not-found).
