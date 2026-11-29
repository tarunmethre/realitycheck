<p align="center">
  <img src="docs/assets/wordmark.svg" alt="RealityCheck" width="290">
</p>

# Your app looks finished. Does it actually work?

RealityCheck is an MIT-licensed, local-first tool for finding incomplete functionality in JavaScript and TypeScript applications. Its CLI reports evidence for empty handlers, hardcoded analytics, placeholder links, swallowed exceptions and explicit implementation stubs. The dashboard lets you inspect findings, run RealityCheck's own tests and compare saved audits.

![RealityCheck displaying the deliberately broken React example after a real static audit](docs/assets/dashboard-overview.png)

## Quick start

Use Node.js 22.12+ on an LTS release line and pnpm 11.25.0. From a checkout or extracted source archive, run:

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm realitycheck scan examples/broken-react-app
pnpm realitycheck dashboard --root .
```

Open the loopback address printed by the dashboard command. Select **New audit** and choose **Broken React example** for a reproducible walkthrough. The deliberately broken example produces five findings, while the comparison React app produces zero with the default rules.

## CLI and dashboard

| Command                                                       | Purpose                                                              |
| ------------------------------------------------------------- | -------------------------------------------------------------------- |
| `pnpm realitycheck scan ./src --ci`                           | Scan a file or subtree and fail CI on emitted high-severity findings |
| `pnpm realitycheck scan . --format sarif`                     | Write SARIF to stdout                                                |
| `pnpm realitycheck audit http://127.0.0.1:5173`               | Passively observe a local application in Chromium                    |
| `pnpm realitycheck verify contract.yaml --allow-interactions` | Execute a local functionality contract                               |
| `pnpm realitycheck dashboard --root .`                        | Launch the built local reporting workspace                           |
| `pnpm realitycheck benchmark`                                 | Measure the labeled static fixtures                                  |
| `pnpm realitycheck rules`                                     | List installed detection rules                                       |
| `pnpm realitycheck explain RC001`                             | Open a rule's criteria and remediation                               |
| `pnpm realitycheck init` / `doctor`                           | Create or validate configuration                                     |

For machine-readable stdout, call `node packages/cli/dist/index.js scan . --format json` directly. The dashboard imports this version 1 JSON, exports JSON and portable HTML, and provides searchable findings with rule, evidence and source location. Scans run under the directory authorized at launch. Its **Test results** workspace runs the repository's Vitest suites and normalizes actual machine-readable runner output.

![Actual Vitest execution in the RealityCheck test results workspace](docs/assets/dashboard-tests.png)

## Evidence and coverage

| Rule  | Observation                                                              |
| ----- | ------------------------------------------------------------------------ |
| RC001 | An interactive JSX event resolves to a local callback with an empty body |
| RC002 | An analytics identifier displayed in JSX resolves to hardcoded data      |
| RC005 | A JSX link has an empty href or bare fragment                            |
| RC008 | A catch block has no statements or recognized suppression comment        |
| RC010 | A function always throws an explicit implementation-placeholder error    |

Confirmed static findings establish a source property. Runtime behavior needs an executed assertion tied to the desired outcome. RealityCheck's browser suite verifies the dashboard itself. JSON and YAML contracts can verify local DOM changes, reload persistence and downloads with explicit interaction authorization.

RealityBench runs ten labeled rule–fixture pairs through the production rule implementations. These small fixtures measure regression behavior for known patterns. See [methodology](docs/benchmarking.md).

## Architecture

```mermaid
flowchart LR
  CLI --> Core[Core scanner]
  UI[React dashboard] --> Server[Loopback server]
  Server --> Core
  Server --> Vitest
  Server --> Runtime[Playwright runtime]
  CLI --> Runtime
  Server --> History[Local JSON records]
  Core --> Parser[Babel parser]
  Core --> Rules[Detection rules]
  CLI --> Reporters
  Server --> Reporters
```

React examples are tested. Next.js and Express manifests are recognized, with framework-specific route semantics still planned. See [architecture](ARCHITECTURE.md) and [limitations](docs/limitations.md).

## Documentation

- [Installation](docs/installation.md) · [Getting started](docs/getting-started.md) · [CLI reference](docs/cli-reference.md) · [Configuration](docs/configuration.md)
- [Dashboard](docs/dashboard.md) · [Test results](docs/test-results.md) · [Detection rules](docs/detection-rules.md) · [Evidence model](docs/evidence-model.md)
- [Runtime verification](docs/runtime-verification.md) · [Functionality contracts](docs/functionality-contracts.md) · [Benchmarking](docs/benchmarking.md)
- [Custom rules](docs/custom-rules.md) · [AI agent skill](docs/ai-agent-integration.md) · [Troubleshooting](docs/troubleshooting.md) · [Release process](docs/releasing.md)
- [Roadmap](ROADMAP.md) · [Contributing](CONTRIBUTING.md) · [Code of conduct](CODE_OF_CONDUCT.md) · [Security](SECURITY.md) · [MIT license](LICENSE)
