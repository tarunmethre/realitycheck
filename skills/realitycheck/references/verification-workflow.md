# Verification workflow

Tie each feature to at least one observable outcome. For a save flow, verify the requested value and read it back after reload. A request status alone cannot establish persistence. Check meaningful rejection or error paths when required. Real payments, purchase flows, messaging and sensitive uploads need designated nonproduction test doubles and explicit authorization.

The [example contract](../assets/example-contract.yaml) is a specification for the RealityCheck runtime command or an equivalent authorized test runner. Use `realitycheck verify contract.yaml --allow-interactions` only for a designated HTTP application on 127.0.0.1 that you are authorized to exercise. If no suitable runtime environment is available, record the missing check as unverified. Avoid fetching or executing scanned project dependencies by default.

Start by naming the acceptance criterion, its implementation boundary and a concrete failure sequence. Run a static scan first, then verify the outcome with the smallest authorized test. Test both recovery and failure when a feature can succeed or fail. An empty or wrong-format download is an observed mismatch; browser startup failure or an action timeout leaves the outcome unverified. Preserve the test command and non-sensitive evidence, then rerun the specific regression and the surrounding suite after a fix.
