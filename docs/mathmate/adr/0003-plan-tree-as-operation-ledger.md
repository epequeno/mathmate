# ADR-0003 — Plan tree is an append-only operation ledger

**Status:** Proposed (binding for the LearnHarness adoption plan) · **Date:** 2026-10-24

## Context

A teaching session needs a visible dependency plan that the model can edit mid-session (`add_node`, `add_edge`, `set_current`, `reparent`). Session history is an append-only JSONL file (`session.rs`): a header line, then one message per line, with atomic tmp+rename writes for whole-file operations.

Two storage shapes were considered: embed plan operations as session lines, or keep mutable plan state in a separate file. Embedding keeps one file but mixes two record kinds and forces every plan read to replay the entire transcript. A separate mutable JSON file is simple to read but loses edit history and needs whole-file rewrites.

## Decision

Store the plan as its own append-only operation ledger at `plans/<session_id>.jsonl`, one operation per line, using `O_APPEND`. The current tree is derived by replay on load. The session transcript remains untouched.

- Operation kinds: `plan_init`, `add_node`, `add_edge`, `remove_node`, `reparent`, `set_current`.
- Stable node IDs; unknown or duplicate IDs produce a model-readable error.
- A corrupt trailing line is dropped, consistent with the session reader.
- The ledger is never rewritten in place in v1. Compaction (append a `snapshot` op) is deferred until a session exceeds ~500 operations.

## Consequences

- The plan survives restarts and its edit history is inspectable.
- Every plan read is a replay; at realistic session sizes (tens of nodes) this is negligible.
- Plan provenance can reference message IDs, so an edit can be traced to the turn that caused it.
- Deleting a session must delete its plan ledger; project deletion must cascade to both.
- If replay cost ever matters, compaction is additive and does not change the reader contract.

## Alternatives considered

- **Mutable `plans/<id>.json` with atomic rename.** Simpler read path, but no history and a crash can only recover the last full snapshot.
- **Plan ops embedded in the session JSONL.** One file, but the transcript becomes a mixed log; loading a plan reads the whole session, and message ordering and plan ordering must be reconciled.
- **SQLite table for plan ops.** Consistent with `graph.db`, but a session's scaffolding then spans two stores and two deletion paths, for no query benefit.

## Links

- Plan: [`../Implementation_LearnerModelAdoption.md`](../Implementation_LearnerModelAdoption.md)
- Session format: [`../../ARCHITECTURE.md`](../../ARCHITECTURE.md) § Data
