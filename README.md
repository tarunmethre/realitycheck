# RealityCheck

**Beyond code. Verify functionality.**

A local-first static analyzer for web applications that look complete but contain inactive controls, placeholder logic or misleading data. RealityCheck reports the source location, the behavior its analyzer observed and a suggested fix. It runs without AI credentials or a cloud service.

## Install from source

Use Node.js 22.12 or newer on an LTS release line and pnpm 11.25.0.

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm realitycheck --help
pnpm realitycheck scan examples/broken-react-app
pnpm realitycheck scan examples/working-react-app
```

The broken example includes one deliberate instance of each built-in rule. The working example persists transactions in browser storage, renders their actual total and generates CSV from the saved records. To open either app, run `pnpm --filter broken-react-app dev` or `pnpm --filter working-react-app dev` and use the URL Vite prints.

## Commands

| Command                      | Purpose                                           |
| ---------------------------- | ------------------------------------------------- |
| `realitycheck init`          | Create a config in the current directory          |
| `realitycheck scan [target]` | Scan a JavaScript or TypeScript file or directory |
| `realitycheck rules`         | List bundled rules                                |
| `realitycheck explain RC001` | Show one rule's criteria and remediation          |
| `realitycheck doctor`        | Validate the local config and rule IDs            |

In the source checkout, call these commands through `pnpm realitycheck`. Run the built executable directly to keep package-manager script banners out of machine-readable stdout.

```sh
node packages/cli/dist/index.js scan /path/to/project/src --format json
node packages/cli/dist/index.js scan /path/to/project --format sarif --ci
node packages/cli/dist/index.js scan /path/to/project --format html --output ./reports
```

Scan filters include `--severity` and `--confidence` as minimum levels, `--rules RC001,RC005`, repeatable `--exclude`, and `--include-tests`. Exit codes are 0 for a completed scan below threshold, 1 for an emitted finding at or above `--fail-on`, and 2 for command, configuration or execution errors. `--ci` supplies a default threshold of high. Skipped source files are listed under diagnostics. Plain output is the default. Reports go to stdout, with save messages on stderr. Existing report files are protected from overwrites.

## Rules

| Rule  | Evidence                                                                                    | Status                    |
| ----- | ------------------------------------------------------------------------------------------- | ------------------------- |
| RC001 | An interactive JSX event resolves to a locally defined empty callback                       | Confirmed source behavior |
| RC002 | A dashboard-like identifier displayed in JSX resolves to a numeric, array or object literal | Suspected                 |
| RC005 | An identifiable JSX link uses an empty href or bare fragment without a declared handler     | Suspected                 |
| RC008 | An empty catch block has no recognized intentional suppression comment                      | Suspected                 |
| RC010 | A function body unconditionally throws an explicit implementation-placeholder error         | Confirmed source behavior |

Confirmed static findings describe observable source behavior. They do not establish the application's runtime outcome. A clean report means the selected rules found no matching patterns in the files that parsed.

An empty save handler, for example, produces `RC001` with the source path, one-based line and column, and evidence that the event resolves to an empty body.

## Configuration

The nearest ancestor containing `realitycheck.config.json`, a package manifest or a Git repository marker establishes the project root. Include and exclude globs are relative to that directory. `scan ./src` limits traversal to that subtree. The scanner respects scoped `.gitignore` files, skips symbolic links and generated directories, and normally excludes tests and fixtures. An explicit include glob or `--include-tests` opts in to test sources while preserving Git ignore and generated-directory exclusions.

```json
{
  "framework": "auto",
  "include": ["src/**/*"],
  "exclude": ["**/*.generated.ts"],
  "maxFileBytes": 1000000,
  "concurrency": 8,
  "rules": {
    "RC005": "off",
    "RC002": "warn"
  },
  "report": { "format": "json", "outputDir": "reports" }
}
```

Omitted options use defaults. CLI formats override the config format, CLI exclusions append to the config list, and CLI rule selection intersects with enabled rules. A rule may be `off`, `warn` (medium), `error` (high), or an object with `level` and `options`. Use bare `--output` to opt into the configured project-relative output directory, or provide an explicit directory.

## Reports

Terminal, JSON, Markdown, portable HTML and SARIF are available. JSON schema version 1 has the following top-level keys.

- `schemaVersion` is the integer 1.
- `framework` is `react`, `next`, `express` or `vanilla`. It records the manifest classification or configured override.
- `findings` holds stable location-based IDs, rule metadata, certainty, evidence and recommendations. Line and column are one-based.
- `diagnostics` lists skipped files and reasons.
- `statistics` records discovered, scanned and skipped sources and wall-clock duration in milliseconds. Excluded files do not count as discovered.

## Scope and limitations

The initial milestone implements static JSX rules and JavaScript/TypeScript AST rules. React examples are tested. Next.js and Express manifest recognition is available, with framework-specific route semantics pending. JSX linking is intra-file and does not resolve arbitrary imported callbacks or project routes. Literal analytics detection is intentionally narrow. Reports use source locations and generated evidence without including raw source snippets by default.

Playwright auditing, runtime contracts, the interactive dashboard and RealityBench remain on the roadmap. See [architecture](ARCHITECTURE.md), [progress](PROGRESS.md), and [contributing](CONTRIBUTING.md).

[MIT License](LICENSE)
