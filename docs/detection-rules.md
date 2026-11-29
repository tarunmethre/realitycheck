# Detection rules

Run `pnpm realitycheck rules` and `pnpm realitycheck explain RC001` to see installed rule descriptions from the engine.

- **RC001** checks JSX handlers whose empty bodies are visible in the same file, including immutable aliases. Imported handlers and mutable or forward references stay unresolved. A later JSX spread or duplicate handler prop can replace the callback. Parameter defaults and destructuring can run behavior even when a body is empty, so those callbacks are excluded.
- **RC002** detects narrowly named analytics values rendered from static local literals, including simple mapped arrays.
- **RC005** detects empty or bare-fragment hrefs on straightforward JSX links. Explicit click handlers and spreads are left to manual review.
- **RC008** detects empty catch blocks without a recognized suppression comment.
- **RC010** detects function bodies that always throw a clear implementation-placeholder error.

Disable a rule explicitly via [configuration](configuration.md) and record the reason in the affected repository. Submit reproducible examples using the false-positive issue form. See [custom rules](custom-rules.md).

## Example: an indirect Save handler

```tsx
const noop = () => {};
const onSave = noop;
<button onClick={onSave}>Save</button>;
```

RC001 confirms that the callback resolves to an empty body. Wire the button to the real local save handler and use a runtime assertion to check the saved value after reload.
