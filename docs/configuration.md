# Configuration

Create a default `realitycheck.config.json` with `pnpm realitycheck init`. The closest ancestor config, package manifest or Git marker establishes the project root. Include and exclude globs are project-relative and scoped Git ignore files apply.

```json
{
  "framework": "auto",
  "include": ["src/**/*"],
  "exclude": ["**/*.generated.ts"],
  "maxFileBytes": 1000000,
  "concurrency": 8,
  "rules": { "RC005": "off", "RC002": "warn" },
  "report": { "format": "json", "outputDir": "reports" }
}
```

Rule values are `off`, `warn` (medium), `error` (high), or an object with `level` and `options`. CLI formats override the config, exclusions append, and rule selection intersects enabled rules. A bare `--output` opts in to the configured output directory inside the project. Dashboard scans constrain root discovery to the server's authorized directory.

See [detection rules](detection-rules.md) and [security](../SECURITY.md).
