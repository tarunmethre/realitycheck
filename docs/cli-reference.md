# CLI reference

Run `pnpm realitycheck --help` or append `--help` to a command.

| Command                                      | Behavior                                               |
| -------------------------------------------- | ------------------------------------------------------ |
| `scan [target]`                              | Read-only static analysis of a directory or file       |
| `init`                                       | Create local JSON config. Existing files are protected |
| `doctor`                                     | Validate config and rule IDs                           |
| `rules` and `explain <id>`                   | Show rule metadata and remediation                     |
| `audit <url>`                                | Passively observe an HTTP application on 127.0.0.1     |
| `verify <contract>`                          | Execute a local YAML or JSON contract                  |
| `benchmark`                                  | Emit measured fixture results as JSON                  |
| `dashboard --root <directory> --port <port>` | Start the built workspace dashboard                    |

A scan accepts `--format`, `--rules RC001,RC005`, minimum `--severity` and `--confidence`, repeatable `--exclude`, `--include-tests`, `--output [directory]`, `--ci` and `--fail-on`. Formats are terminal, JSON, Markdown, HTML and SARIF. Exit 0 means execution finished below the configured threshold. Exit 1 means an emitted finding reached the threshold. Exit 2 means execution or config failed. `--ci` defaults to a high threshold. Use the built executable directly for automation that reads stdout.

See [configuration](configuration.md) and [dashboard](dashboard.md).

See [runtime verification](runtime-verification.md) for browser setup and the interaction opt-in. Contract mismatches exit 1. Browser observations marked unverified require checking the reported status.
