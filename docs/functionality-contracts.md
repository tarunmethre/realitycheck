# Functionality contracts

A YAML or JSON contract names a behavior, supplies an authorized loopback test URL and lists up to 20 actions or assertions. For example:

```yaml
name: Working example loads
url: http://127.0.0.1:5173
steps:
  - assert: text
    selector: h1
    equals: Operations dashboard
```

Run the working React example with `pnpm --filter working-react-app dev`, use its printed port in the contract, and run `pnpm realitycheck verify contract.yaml`. For interactions, inspect the contract first and pass `--allow-interactions`. The [profile contract](../skills/realitycheck/assets/example-contract.yaml) demonstrates checking a locally stored value after reload.

Actions include `navigate` with `path`, `click` and `check` with `selector`, `fill` and `select` with `selector` and `value`, `wait` with `ms`, `reload` and `download` with `selector` and optional `extension`.

Assertions include `visible`, `text`, `inputValue`, `persistence` and `count` with a selector. Value assertions use `equals`. A persistence assertion requires a prior reload. `url` and `httpStatus` use `equals`, `network` uses `method`, `path` and `status`, `storage` uses `area` (local or session), `key` and `equals`, and `downloadExists` checks a prior nonempty download.

An action or HTTP status alone stays unverified. Expected assertion mismatches are failed. Browser errors or operation timeouts may leave later steps skipped and the outcome unverified. Downloads can check size and suggested extension, without inspecting content or retaining the artifact.

A persistence assertion requires reloading the current page since its last navigation. Text and input assertions retry until their observation window closes. An observed empty download or extension mismatch fails the contract. A browser error or timeout while acquiring a download remains unverified.
