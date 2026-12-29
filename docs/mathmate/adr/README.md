# Architecture Decision Records

Short, numbered records of decisions that constrain more than one feature and are expensive to reverse. Each record is immutable once accepted; a reversal is a new ADR that supersedes the old one.

**When to write one.** Write an ADR when a decision (a) changes a data model or a public boundary, (b) constrains future work beyond the feature that prompted it, or (c) deliberately contradicts an existing roadmap item. Do not write one for ordinary feature choices, UI details, or anything already covered by `docs/ARCHITECTURE.md`.

**Format.** Context → Decision → Consequences → Alternatives considered. Keep it under one page. Link the implementation plan that depends on it.

| ADR | Title | Status |
|---|---|---|
| [0001](0001-evidence-first-learner-model.md) | Evidence-first learner model; mastery is derived | Proposed |
| [0002](0002-extraction-runs-in-webview.md) | Extraction runs in the webview | Proposed |
| [0003](0003-plan-tree-as-operation-ledger.md) | Plan tree is an append-only operation ledger | Proposed |

These three support [`../Implementation_LearnerModelAdoption.md`](../Implementation_LearnerModelAdoption.md). They become **Accepted** when Stage 0 of that plan lands.
