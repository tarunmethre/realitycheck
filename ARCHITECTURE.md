# Architecture

The CLI delegates parsing, discovery and evidence collection to the core scanner. The scanner takes a validated JSON configuration and an optional programmatic rule registry. It parses each source file once and shares its AST across enabled rules. Files are read in bounded batches and findings are deduplicated by rule and location. Syntax errors produce file diagnostics.

| Package  | Public entry points                                               |
| -------- | ----------------------------------------------------------------- |
| shared   | Configuration schema and report types                             |
| parser   | Babel parsing, traversal and local binding lookup                 |
| rules    | Built-in rules, `defineRule`, `runRule` and analysis context      |
| runtime  | Loopback Playwright observation and validated YAML/JSON contracts |
| core     | `scan`, `loadConfig` and `findProjectRoot`                        |
| reporter | Pure terminal, JSON, Markdown, HTML and SARIF renderers           |
| cli      | Executable command interface                                      |

There are no reverse dependencies from the parser or shared package. No package executes source under analysis. JSON configuration cannot name a module to load. A calling program may register trusted rule objects explicitly using `scan(target, { customRules })`.

See `tests/unit/rules.test.ts` for the rule test pattern. Use a Babel visitor through `context.visit` and call `context.report` with an AST node, evidence, confidence and status. Keep evidence generic if the underlying node could contain credentials. Framework adapter APIs remain planned.

## Dashboard

The React dashboard uses a Node HTTP server bound to loopback. Browser POST requests require a server-generated key and same-origin validation. An isolated worker runs the same core scanner as the CLI. Vitest starts from a fixed registry, with suite filtering instead of browser-supplied commands. Server-Sent Events deliver job updates and normalized results. Audit files use UUID names and writes are committed by atomic rename. The frontend validates imported reports and renders evidence as text.

The runtime package runs Chromium with isolated storage. The CLI imports it only for runtime commands, and the dashboard runs it in a separate process. The runtime checks one authorized origin, blocks HTTP redirects and writes, and keeps only aggregate network counts and bounded assertion evidence.

## Analysis and report boundaries

The parser follows a bounded chain of same-file immutable bindings and transparent TypeScript wrappers. A rule decides whether the resolved syntax supports a finding. Imports, mutable bindings and cycles terminate resolution; the scanner does not execute source code or load the scanned project's dependencies.

The shared package defines the scan report schema and derives its public TypeScript types from that schema. Dashboard imports and stored reports validate against it. The dashboard's import-specific finding limit and storage size limit are enforced at entry points. TypeScript builds enforce exact optional properties, explicit returns and switch fallthrough checks.
