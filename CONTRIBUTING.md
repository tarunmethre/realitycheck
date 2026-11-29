# Contributing to RealityCheck

Documentation fixes, reproducible reports, and narrowly scoped detector improvements are welcome. Read the [code of conduct](CODE_OF_CONDUCT.md) before taking part.

## Set up a checkout

Use Node.js on a supported LTS release (22.12 or later) and pnpm 11.25.0.

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm test
```

Before opening a pull request, run the checks relevant to your change.

| Change                | Checks                                                                        |
| --------------------- | ----------------------------------------------------------------------------- |
| Docs                  | `pnpm docs:check` and `pnpm format:check`                                     |
| CLI, scanner, or rule | `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm realitycheck benchmark` |
| Dashboard or runtime  | `pnpm test`, then `pnpm exec playwright install chromium` and `pnpm test:e2e` |

## Report an issue

Pick the matching [issue form](https://github.com/tarunmethre/realitycheck/issues/new/choose). Include the command, RealityCheck commit or version, expected behavior, actual behavior, and a minimal sanitized example. For false positives, include the rule ID and why the code is legitimate. Use [private security reporting](SECURITY.md) for vulnerabilities.

## Make a first contribution

- Add a minimal valid case where a rule should suppress a finding.
- Reproduce a documented workflow and clarify a missing instruction.
- Add a small accessibility regression test for a dashboard interaction.

For rule changes, pair a positive case with a negative one and describe what the rule can infer from the evidence. See [custom rules](docs/custom-rules.md) and [test conventions](docs/test-results.md).

Keep pull requests focused and describe what you verified. The [release guide](docs/releasing.md) covers package checks and publication.
