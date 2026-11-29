<p align="center">
  <img src="docs/assets/wordmark.svg" alt="RealityCheck" width="290">
</p>

# RealityCheck

Find incomplete behavior in JavaScript and TypeScript apps. RealityCheck scans source for evidence of unwired controls and placeholder logic, then lets you test specific behaviors in a local browser.

[![CI](https://github.com/tarunmethre/realitycheck/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/tarunmethre/realitycheck/actions/workflows/ci.yml)
[![RealityBench](https://github.com/tarunmethre/realitycheck/actions/workflows/benchmark.yml/badge.svg?branch=main)](https://github.com/tarunmethre/realitycheck/actions/workflows/benchmark.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

[Quick start](#quick-start) · [What it checks](#what-it-checks) · [Documentation](#documentation) · [Contributing](CONTRIBUTING.md)

## Quick start

Use Node.js on a supported LTS release (22.12 or later) with npm. RealityCheck is available from source.

```sh
git clone https://github.com/tarunmethre/realitycheck.git
cd realitycheck
npm run setup
npm run realitycheck -- scan examples/broken-react-app --rules RC001
```

`npm run setup` installs dependencies with the pinned pnpm version through `npx` and builds RealityCheck. No global pnpm installation is needed.

The first scan shows why the example's Save control does nothing.

```text
[HIGH] RC001 Empty event handler (confirmed, high confidence)
src/main.jsx:16:15
  onClick resolves to a callback with an empty body.
```

Scan a project you control with `npm run realitycheck -- scan /path/to/project`. Use `--format json`, `sarif`, or `html` for reporting. See the [CLI reference](docs/cli-reference.md) for filters, exit codes, and machine-readable output.

### Open the dashboard

```sh
npm run realitycheck -- dashboard --root .
```

Open the address printed by the command. Choose **New audit → Broken React example** to inspect the results. The dashboard can compare saved scans, run RealityCheck's own Vitest suites, and display the results of application contracts.

![RealityCheck dashboard showing evidence from a scan of the broken React example](docs/assets/dashboard-overview.png)

## What it checks

| Check                          | Evidence                                                              |
| ------------------------------ | --------------------------------------------------------------------- |
| Empty event handlers · RC001   | An interactive JSX event resolves to an empty local callback          |
| Hardcoded analytics · RC002    | JSX renders a metric from recognizable static data                    |
| Placeholder navigation · RC005 | A JSX link points to an empty destination or bare fragment            |
| Silent failures · RC008        | A catch block has no statements or recognized suppression comment     |
| Placeholder logic · RC010      | A function always throws an explicit implementation-placeholder error |

A confirmed static finding establishes a property of the source. A runtime contract can verify a specific outcome, such as a value surviving reload or a download containing bytes. Runtime checks use HTTP loopback targets, block write requests and redirects, and require explicit authorization for browser interactions. [Run a browser check](docs/runtime-verification.md) · [Read the limitations](docs/limitations.md)

The bundled React examples exercise the supported patterns. Next.js and Express are recognized from manifests. Route analysis and broader framework support are planned. RealityBench evaluates the five rules on 20 labeled regression fixtures and reports results by difficulty and framework. [Benchmark methodology](docs/benchmarking.md) · [Measured quality results](QUALITY_REPORT.md)

## Documentation

| I want to…                                    | Start here                                                                                                               |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Install and run my first scan                 | [Installation](docs/installation.md) · [Getting started](docs/getting-started.md)                                        |
| Configure scans or use them in CI             | [CLI reference](docs/cli-reference.md) · [Configuration](docs/configuration.md)                                          |
| Read and share reports                        | [Dashboard](docs/dashboard.md) · [Evidence model](docs/evidence-model.md)                                                |
| Verify an application in Chromium             | [Runtime verification](docs/runtime-verification.md) · [Functionality contracts](docs/functionality-contracts.md)        |
| Understand results or extend detection        | [Detection rules](docs/detection-rules.md) · [Custom rules](docs/custom-rules.md) · [Test results](docs/test-results.md) |
| Use RealityCheck with an AI coding agent      | [Agent skill installation](docs/ai-agent-integration.md)                                                                 |
| Troubleshoot or understand the implementation | [Troubleshooting](docs/troubleshooting.md) · [Architecture](ARCHITECTURE.md)                                             |

## Contributing

Start with a reproducible example, a documentation fix, or a positive and negative fixture for a rule. [Contribution guide](CONTRIBUTING.md) · [Open an issue](https://github.com/tarunmethre/realitycheck/issues/new/choose) · [Roadmap](ROADMAP.md) · [Changelog](CHANGELOG.md)

Report security issues through the process in [SECURITY.md](SECURITY.md). RealityCheck is available under the [MIT license](LICENSE).
