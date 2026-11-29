# Evidence model

Schema version 1 scan reports carry `framework`, `findings`, `diagnostics` and `statistics`. A finding contains a location-based ID, rule ID, severity, confidence, status, explanatory evidence and remediation. Source positions are one-based. Existing reports may omit the optional rule execution count.

A confirmed static observation describes a source property. Suspected findings need review, and unverified status records an unmet evidence requirement. Treat runtime success as verified only after an outcome assertion. Static evidence intentionally omits raw snippets. The dashboard displays snippets only when supplied in an imported report and renders them as text.

See [detection rules](detection-rules.md) and [security](../SECURITY.md).
