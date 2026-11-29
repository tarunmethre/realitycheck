# Runtime verification

Install Chromium using `pnpm exec playwright install chromium`. Start a trusted test application on HTTP at `127.0.0.1` and run:

```sh
pnpm realitycheck audit http://127.0.0.1:5173
pnpm realitycheck verify contract.yaml --allow-interactions
```

In the dashboard, open **Runtime verification** for passive observation or paste a YAML/JSON contract. Only opt in to interactions for a trusted application and review the configured steps first. The browser begins with fresh storage and blocks HTTP redirects, cross-origin requests, writes, WebSockets and service workers. A passive observation reports counts for responses, HTTP and page errors, blocked requests and interactive elements. An observation alone stays unverified.

The [contract format](functionality-contracts.md) supports page and storage assertions. The separate dashboard QA suite runs with `pnpm test:e2e`.

![A verified heading contract and its executed assertion in the dashboard](assets/dashboard-runtime.png)
