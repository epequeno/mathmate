# ADR-0002 — Extraction runs in the webview

**Status:** Proposed (binding for the LearnHarness adoption plan) · **Date:** 2026-10-24

## Context

`docs/ARCHITECTURE.md` states the current invariant: the webview calls model providers directly with `fetch`; the Rust side does not proxy model traffic. The CSP `connect-src` is scoped to IPC and the three provider hosts. Keys are resolved in the webview.

Graph extraction requires an LLM call. Two options: keep the invariant and run extraction in TypeScript, or add a Rust-side model proxy for background jobs. A proxy would centralize keys, enable true background execution, and duplicate provider handling that already exists in `providers.ts`.

## Decision

Extraction runs in the webview (TypeScript), using the existing provider layer. No Rust model proxy is added in this plan.

- Extraction is an explicit, bounded action ("Consolidate" / notes import), not an always-on daemon.
- Progress and idempotency are persisted in `extraction_runs` (status, content hash, prompt hash, model).
- A run that is `pending` or `running` when the app closes is resumed on next launch.
- The Rust side validates and persists the result transactionally; it never calls a model.

## Consequences

- Extraction stops when the app closes. Acceptable for a desktop tutoring app and a user-triggered job; the checkpoint makes it resumable.
- Provider behavior, retries, and key handling stay in one place.
- Long extractions compete with the chat for the webview's network stack; run them sequentially and show progress.
- If background extraction becomes a product requirement, adding a Rust proxy is a new ADR that supersedes this one — it is not an incidental refactor.

## Alternatives considered

- **Rust proxy for all model traffic.** Rejected for now: contradicts a documented security boundary and duplicates `providers.ts`, including the Anthropic wire format.
- **Rust proxy only for extraction.** Rejected for now: a second provider implementation for one feature, plus key handling in two places.
- **Cron/background daemon outside the app.** Rejected: platform packaging cost; no evidence the workload needs it.

## Links

- Plan: [`../Implementation_LearnerModelAdoption.md`](../Implementation_LearnerModelAdoption.md)
- Current invariant: [`../../ARCHITECTURE.md`](../../ARCHITECTURE.md) § Security model
