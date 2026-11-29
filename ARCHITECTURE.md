# Architecture

The CLI delegates parsing, discovery and evidence collection to the core scanner. The scanner takes a validated JSON configuration and an optional programmatic rule registry. It parses each source file once and shares its AST across enabled rules. Files are read in bounded batches and findings are deduplicated by rule and location. Syntax errors produce file diagnostics.

| Package  | Public entry points                                          |
| -------- | ------------------------------------------------------------ |
| shared   | Configuration schema and report types                        |
| parser   | Babel parsing, traversal and local binding lookup            |
| rules    | Built-in rules, `defineRule`, `runRule` and analysis context |
| core     | `scan`, `loadConfig` and `findProjectRoot`                   |
| reporter | Pure terminal, JSON, Markdown, HTML and SARIF renderers      |
| cli      | Executable command interface                                 |

There are no reverse dependencies from the parser or shared package. No package executes source under analysis. JSON configuration cannot name a module to load. A calling program may register trusted rule objects explicitly using `scan(target, { customRules })`.

See `tests/unit/rules.test.ts` for the rule test pattern. Use a Babel visitor through `context.visit` and call `context.report` with an AST node, evidence, confidence and status. Keep evidence generic if the underlying node could contain credentials. Contract, runtime and framework adapter APIs will be designed alongside their first implementations.
