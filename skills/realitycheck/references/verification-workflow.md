# Verification workflow

Tie each feature to at least one observable outcome. For a save flow, verify the requested value and read it back after reload. A request status alone cannot establish persistence. Check meaningful rejection or error paths when required. Real payments, purchase flows, messaging and sensitive uploads need designated nonproduction test doubles and explicit authorization.

The [example contract](../assets/example-contract.yaml) is a specification for the RealityCheck runtime command or an equivalent authorized test runner. Use `realitycheck verify contract.yaml --allow-interactions` only for a designated HTTP application on 127.0.0.1 that you are authorized to exercise. If no suitable runtime environment is available, record the missing check as unverified. Avoid fetching or executing scanned project dependencies by default.
