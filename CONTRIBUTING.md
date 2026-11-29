# Contributing

Install with Node.js 22 LTS and pnpm 11.25.0. Run `pnpm install --frozen-lockfile`, then `pnpm typecheck`, `pnpm lint`, `pnpm format:check` and `pnpm test`.

For rule changes, add a positive and negative case showing the intended evidence boundary. For a false positive, share a minimal sanitized source file, exact rule ID, command and expected result. Good first contributions include examples of valid empty callbacks with documented intent and cases where legitimate anchor navigation resembles a placeholder.

Before a release, review the lockfile, run CI, pack each package with pnpm, and install the archives together in an isolated project to exercise the CLI executable. Package publication requires an explicit maintainer decision.

For a first contribution, choose a narrow documented pattern and add one negative fixture before changing detection. Verify it with `pnpm test` and `pnpm realitycheck benchmark`. For dashboard changes, run the Chromium suite and check the keyboard and narrow-viewport flows described in the browser tests. See [custom rules](docs/custom-rules.md), [testing](docs/test-results.md) and [release preparation](docs/releasing.md).
