# Detection rules

Run `pnpm realitycheck rules` and `pnpm realitycheck explain RC001` to see installed rule descriptions from the engine.

- **RC001** detects empty local JSX handlers. Imported handlers are unresolved.
- **RC002** detects narrowly named analytics values rendered from static local literals, including simple mapped arrays.
- **RC005** detects empty or bare-fragment hrefs on straightforward JSX links. Explicit click handlers and spreads are left to manual review.
- **RC008** detects empty catch blocks without a recognized suppression comment.
- **RC010** detects function bodies that always throw a clear implementation-placeholder error.

Disable a rule explicitly via [configuration](configuration.md) and record the reason in the affected repository. Submit reproducible examples using the false-positive issue form. See [custom rules](custom-rules.md).
