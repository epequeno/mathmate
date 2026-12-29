# ADR-0001 — Evidence-first learner model; mastery is derived

**Status:** Proposed (binding for the LearnHarness adoption plan) · **Date:** 2026-10-24

## Context

The roadmap's Phase 17C proposes a `mastery(topic, level REAL, last_assessed, attempts, hints_needed)` table, and Phase 11 proposes 4-axis mastery scores. LearnHarness, by contrast, stores only true propositions and their edges, plus an event ledger, and explicitly refuses to store learner-relative state in the graph — understanding is inferred on read.

MathMate needs a learner model that the tutor can inject every turn. A stored scalar invites two failures: it goes stale silently, and it becomes the thing optimized instead of the evidence. A pure evidence ledger cannot go stale because the state is a query; it is also auditable and survives rubric changes.

## Decision

The concept graph stores only:

- **propositions** (`concepts.name`, `concepts.statement`, `concepts.aliases`),
- **dependency edges** (`follows`, `supports`),
- **evidence** (session/message-scoped observations: attempted, solved, failed, hint, quiz outcome, self-report),
- **provenance** (source and message references on evidence).

It does **not** store a mastery level, score, confidence, or any other scalar per concept. Learner state (known / weak / frontier / unassessed) is derived by one function from evidence and topology, and may be cached only as a version-stamped snapshot that can be recomputed.

This supersedes the schema portion of Phase 17C and the 4-axis scoring portion of Phase 11. The graph view itself remains Phase 11 work and reads this data.

## Consequences

- Adaptive scaffolding (Phase 17C) consumes derived state; the call site does not change, only the source of truth.
- Recomputing state is cheap at MathMate's scale (hundreds to low thousands of concepts per project); no denormalization is needed in v1.
- Deleting a wrong evidence row changes the derived state correctly, with no migration.
- If a numeric score is ever needed in the UI, it is computed at read time from named inputs and labeled as a summary. It is never persisted as ground truth.
- Extraction must be careful about what counts as evidence; a mislabeled quiz outcome affects state until corrected.

## Alternatives considered

- **Stored mastery scalar (roadmap 17C as written).** Rejected: stale, unauditable, and conflates "model says" with "evidence shows."
- **Hybrid: store a score and evidence.** Rejected: two sources of truth; the score will drift and be treated as canonical.
- **No graph at all, keep FTS memories.** Rejected: cannot represent prerequisites or attach outcomes to concepts.

## Links

- Plan: [`../Implementation_LearnerModelAdoption.md`](../Implementation_LearnerModelAdoption.md)
