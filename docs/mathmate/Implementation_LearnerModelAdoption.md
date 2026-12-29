# Implementation Plan — Adopt LearnHarness's Learner-Model Architecture

**Status:** proposed (not started) · **Raised:** 2026-10-24 · **Source:** comparison of `amosblomqvist/learnharness` (AGPL-3.0, v0.3.4) with this repo

## Why

MathMate's learner model is currently a flat `learner_profile` key-value table plus free-text memories retrieved by FTS5 over the first 200 characters of the user's message (`chatStore.ts`, `memory.rs`). There is no representation of *what the student knows*, only text that might be relevant. Consequences:

- Every session re-establishes the student's level from the conversation.
- Memory retrieval is lexical, so it misses structural context (prerequisites, earlier failures) that is not phrased like the current question.
- The roadmap's Phase 11 knowledge graph and Phase 17C mastery tracking were designed as separate features (a graph view; a `mastery` table with a scalar level). Neither has a data model that the tutor can actually use each turn.
- The hint ladder and practice bank are strong, but practice selection is topic/difficulty filtering, not "what this student is currently weak on."

LearnHarness demonstrates a coherent alternative that fits MathMate's direction: **store evidence, derive understanding, inject the derived model into teaching, and select practice from it.** This plan adopts that architecture, not its stack or its code.

## What to adopt, and what not to

| LearnHarness feature | Decision | Notes |
|---|---|---|
| Probe phase before teaching | **Adopt** | Session-scoped, visible divider, no hard gate on the learner |
| Plan tree as a structured, agent-editable object | **Adopt** | Session scaffolding only; not the global graph |
| Persistent concept graph of propositions and dependency edges | **Adopt** | Project-scoped, evidence-first, derived state |
| Graph-as-context injection with a token budget | **Adopt** | Replaces nothing; augments the existing memory block |
| Practice targeting weak/frontier concepts | **Adopt** | Select from the curated bank; no generated problem sets |
| Notes import into the same graph | **Adopt** | Reuses the existing vault links |
| Session presented as a lesson document, not chat bubbles | **Defer** | Large UI change, not on the critical path |
| Extractor → auditor → merger pipeline | **Partial** | Extractor + quote-or-drop + deterministic merge first; add the auditor when volume justifies it |
| Generated practice sets from a frozen graph snapshot | **Reject for now** | The curated bank is the integrity feature; generated problems are unvalidated |
| Scalar mastery stored per node | **Reject** | Contradicts evidence-first design; see ADR-0001 |
| Electron/Next.js stack, AGPL code | **Reject** | Tauri/Rust stays; read for design, never copy code |
| CI | **Reject** | Owner decision: tests stay local |

## Decisions

Three decisions constrain everything below and are recorded as ADRs in `docs/mathmate/adr/`:

- [ADR-0001](adr/0001-evidence-first-learner-model.md) — the graph stores propositions, edges and evidence; mastery is derived, never stored as a scalar.
- [ADR-0002](adr/0002-extraction-runs-in-webview.md) — extraction runs in the webview, not through a new Rust model proxy.
- [ADR-0003](adr/0003-plan-tree-as-operation-ledger.md) — the plan tree is an append-only operation ledger with a derived view.

## Data model

### Concept graph — new `graph.db`

A separate SQLite database under the injected base directory (`~/.mathmate/graph.db`), not an extension of `memory.db`. Reasons: independent migrations, project-scoped queries, and no coupling to the memory schema while the service-layer migration is still in flight.

```sql
CREATE TABLE concepts (
  id           TEXT PRIMARY KEY,
  project_id   TEXT NOT NULL,
  name         TEXT NOT NULL,           -- short label, presentational
  statement    TEXT NOT NULL,           -- canonical proposition, the identity anchor
  aliases      TEXT NOT NULL DEFAULT '[]',
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
);

CREATE TABLE concept_edges (
  id           TEXT PRIMARY KEY,
  project_id   TEXT NOT NULL,
  src_id       TEXT NOT NULL REFERENCES concepts(id),
  dst_id       TEXT NOT NULL REFERENCES concepts(id),
  kind         TEXT NOT NULL CHECK (kind IN ('follows', 'supports')),
  created_at   TEXT NOT NULL,
  UNIQUE (project_id, src_id, dst_id, kind)
);

CREATE TABLE evidence (
  id           TEXT PRIMARY KEY,
  concept_id   TEXT NOT NULL REFERENCES concepts(id),
  project_id   TEXT NOT NULL,
  session_id   TEXT,
  message_id   TEXT,
  source       TEXT NOT NULL CHECK (source IN ('session', 'note', 'problem_attempt', 'manual')),
  kind         TEXT NOT NULL CHECK (kind IN ('explained', 'attempted', 'solved', 'failed',
                                             'hint', 'quiz_correct', 'quiz_miss', 'self_report')),
  detail       TEXT,
  created_at   TEXT NOT NULL
);

CREATE TABLE extraction_runs (
  id           TEXT PRIMARY KEY,
  project_id   TEXT NOT NULL,
  source_kind  TEXT NOT NULL CHECK (source_kind IN ('session', 'note')),
  source_id    TEXT NOT NULL,
  content_hash TEXT NOT NULL,
  model        TEXT NOT NULL,
  prompt_hash  TEXT NOT NULL,
  status       TEXT NOT NULL CHECK (status IN ('pending', 'running', 'done', 'failed')),
  error        TEXT,
  started_at   TEXT,
  finished_at  TEXT,
  UNIQUE (source_kind, source_id, content_hash)
);

CREATE VIRTUAL TABLE concepts_fts USING fts5(name, statement, aliases, content=concepts, content_rowid=rowid);
```

**Derived state, not a column.** Per concept, the tutor-visible state is computed from evidence: `solved`/`attempted` counts, `hint` count, latest `quiz_miss`, recency. The derivation lives in one function (`services/graph.rs`), is unit-tested against fixture ledgers, and is allowed to be cached only as a version-stamped snapshot. No `mastery` table and no level column.

**Project scope.** Every row carries `project_id`. Projects already represent a subject or course, so the default graph is the current project; a cross-project view is a query, not a schema change.

### Plan tree — `plans/<session_id>.jsonl`

Append-only operation ledger, one JSON object per line:

```json
{"type":"plan_init","node_id":"n1","statement":"...","at":"2026-10-24T..."}
{"type":"add_node","node":{"id":"n2","statement":"...","status":"upcoming"},"at":"..."}
{"type":"add_edge","src":"n1","dst":"n2","at":"..."}
{"type":"set_current","node_id":"n2","at":"..."}
{"type":"remove_node","node_id":"n3","at":"..."}
{"type":"reparent","node_id":"n2","parent":"n1","at":"..."}
```

The tree is reconstructed on load; the file is never rewritten in place. Writes are `O_APPEND` + `fsync`, one line per operation. A corrupt trailing line is dropped, matching the existing session-reader behavior. If the ledger exceeds a threshold (say 500 ops), add a compaction step that appends a `snapshot` op and ignores earlier ops — do not compact in v1.

### Phase marker — session JSONL

Add one line type to the session format:

```json
{"type":"phase","phase":"probe|teach|practice","at":"..."}
```

Loader applies the last marker; sessions without one default to `teach` (legacy behavior). This keeps the session append-only and gives the transcript a durable divider.

> **Coordination:** `session.rs` (legacy) and `services/session.rs` both parse the JSONL today. Add the variant to both, or land this after step 2 of `Implementation_ServiceLayerCompletion.md`. Do not create a third parser.

## Stages

Each stage is shippable and test-gated. Estimates assume one developer.

### Stage 0 — Decisions and scaffolding (1 day)

- Review and accept ADR-0001..0003 (drafted with this plan in `docs/mathmate/adr/`; linked from `Home.md`).
- Add `services/graph.rs` with `GraphService::new(base_dir)`, connection setup, migrations, and a health check. Register it in `AppServices`.
- Add `ToolContext { base_dir, project_id, session_id, vault_path }` and thread it through `execute_tool`, replacing the loose `(vault_path, project_id)` arguments. This is the enabling refactor for plan tools.
- Add a `graph_enabled` app setting (default off for existing installs, on for new ones).

**Exit:** `cargo test` green; the new service opens and migrates an empty DB; no behavior change with the flag off.

### Stage 1 — Plan tree (3–4 days)

- `services/plan.rs`: append/read/replay ops, `PlanState` derivation, stable node IDs, schema validation for statements and edges (cycle check for `follows`).
- Tools: `plan_init`, `plan_add_node`, `plan_add_edge`, `plan_set_current`, `plan_remove_node`, `plan_reparent`. Definitions in `tools/plan.rs`; dispatch through the new `ToolContext`. These tools are always available in `probe_teach` mode, never in plain chat.
- Prompt fragment (`lib/turn/prompt.ts`): the tree's current state, the current node, and the rule "edit the plan when the learner's needs change; never invent nodes the lesson does not use." Keep `buildSystemPrompt` pure — pass the tree as an input.
- UI: right-side collapsible `PlanPanel` (components/), rendering nodes with done/current/upcoming states; a plan update event refreshes it. Persist the collapsed state per session.
- Rust command `load_plan(session_id)`; TypeScript type generation via the existing `ts-rs` export.

**Exit criteria:** a session can be created, a plan authored by the model, edited mid-session, and reloaded after an app restart; an invalid op is rejected with a model-readable error; unit tests cover replay, cycle rejection, and corrupt trailing lines.

### Stage 2 — Probe phase (2–3 days)

- Extend the session JSONL with the `phase` marker (both readers, or after the service migration).
- `probe_teach` learning mode: project field `learning_mode: "chat" | "probe_teach"`, default `chat` for existing projects and `probe_teach` for new projects created with the Socratic or Olympiad styles. Expose it in project settings; per-session override stored as a marker.
- Prompt: probe instructions (locate the boundary of understanding with a few targeted questions; do not teach until the phase marker is written) plus a `set_phase` tool. The tool writes the marker and returns the new phase.
- UI: a divider in the transcript at each phase marker; probe questions render like normal turns; teaching-phase check questions stay collapsed behind a reveal button.
- Guard: the model cannot call `set_phase` more than twice per session, and the phase must be one of the three values.

**Exit criteria:** a new session starts in probe, transitions once, the divider survives reload, and legacy sessions render unchanged.

### Stage 3 — Concept graph and extraction (5–7 days)

- `services/graph.rs`: upsert concepts (exact-statement or alias match only in v1), insert edges idempotently, append evidence, FTS search, neighborhood query, derived-state query.
- Extraction runs in the webview (ADR-0002). New module `src/lib/graph/extract.ts`:
  - input: rendered transcript or note text, project id, source id, content hash;
  - output: validated JSON — propositions with a **verbatim quote**, edges with the quote that asserts them, and evidence rows for quiz outcomes/attempts;
  - **quote-or-drop:** any concept or edge without a matching quote is discarded before persistence; quotes are checked against normalized source text locally;
  - cheap model from the existing config; hard cap on input tokens and on concepts per run.
- Commands: `start_extraction`, `apply_extraction` (transactional: concepts, edges, evidence, run status), `list_extraction_runs`.
- Triggers: explicit "Consolidate" action in the project menu, and an optional post-wrap-up prompt. No background daemon, no auto-run on every turn. Resume a `pending`/`running` run on next launch.
- Notes import: `import_notes(project_id, paths)` chunks Markdown, hashes each file, and runs the same pipeline with `source_kind = note`. Re-import is idempotent by content hash.
- UI: a project-level graph list/table first (statement, edges count, evidence count, derived state). The force-directed canvas stays in Phase 11; this plan does not build it.

**Exit criteria:** a fixture transcript extracts deterministically under a stubbed model; quote-less items are dropped; re-running the same source is a no-op; a note import and a session extraction land in the same project graph.

### Stage 4 — Graph-derived context injection (3–4 days)

- `src/lib/graph/context.ts`: build the learner-model block from the graph.
  - seed: FTS over concepts using the user's input (same 200-char query discipline as memory);
  - expand: one hop along `follows` in both directions;
  - add: up to 3 concepts with recent `failed`/`quiz_miss`/high `hint` evidence in the project;
  - rank and truncate to a fixed token budget (start at 800 tokens);
  - render: `Known` / `Weak` / `Prerequisites` sections, statements only, no raw evidence.
- `buildSystemPrompt` gains `graphContext`; the block goes before the memory block. Empty graph → byte-identical prompt to today (golden test).
- `chatStore` fetches the block alongside memories; the context panel shows what was injected and why (concept ids and selection reason), so the injection is inspectable.
- Failure policy: graph retrieval errors degrade to no block; they never fail the turn.

**Exit criteria:** a graph with known and weak concepts produces the expected block under a fixture input; the token cap holds; the prompt golden test proves no change when the graph is empty.

### Stage 5 — Graph-driven practice (2–3 days)

- Tag every bundled problem with one or more concept statements. Sixty problems is a manual pass; validate the mapping in a test that every problem resolves to at least one concept in the bank's own vocabulary.
- Practice picker gains a "Target weak concepts" mode: rank problems by overlap with weak/frontier concepts, then topic/difficulty. Show why a problem was chosen (concept label).
- Hint ladder, outcome recording, and vault notes stay unchanged; each recorded attempt also appends `attempted`/`solved`/`failed` evidence.
- No generated problems. If generation is ever added, it must be labeled and excluded from graded practice.

**Exit criteria:** with a fixture graph, selected problems demonstrably match weak concepts; with an empty graph, the picker behaves exactly as today.

### Stage 6 — Deferred: lesson-document presentation (not scheduled)

Typed blocks, a chronological spine, interjection cards, and document typography. This is the most visible LearnHarness idea and the least compatible with MathMate's current UI. Revisit only after Stages 1–5 are in use; do not bundle it with the data-model work.

## Relationship to existing roadmap items

| Existing item | Effect of this plan |
|---|---|
| Phase 11 — 4-axis mastery scoring and knowledge graph view | **Superseded in part.** The graph is built here; mastery becomes a derived query (ADR-0001), not a 4-axis score. The canvas view remains Phase 11 work and reads this graph. |
| Phase 17C — mastery table, adaptive hint difficulty | **Superseded schema.** Adaptive scaffolding reads derived state instead of `mastery(level REAL)`. Spaced repetition can consume the same evidence. |
| Phase 17B — hint ladder as default | Complementary. Probe/teach mode gives the ladder a natural place to start; no change to the ladder itself. |
| Phase 16B — problem bank and practice sessions | Extended with concept tags and weak-concept selection. |
| `Implementation_ServiceLayerCompletion.md` | Stage 0's `ToolContext` and Stage 1's `PlanService` must be built in `services/`, never as legacy flat modules. Stage 2 touches session parsing, so coordinate with the session-migration step. |

## Test plan

No test may call a model or the network. This mirrors LearnHarness's deterministic suite and MathMate's existing style.

- **Rust:** graph migrations, upsert idempotency, alias matching, edge cycle rejection, plan replay (including corrupt trailing line), phase-marker parsing, evidence derivation.
- **TypeScript:** extraction validation and quote matching against fixture transcripts, context selection under a fixed token budget, prompt golden tests with and without a graph, practice ranking.
- **Manual smoke:** create a probe/teach project → answer probe questions → confirm plan panel and phase divider → consolidate the session → restart → send a turn that mentions a weak concept and confirm the context panel shows the injected block → run a targeted practice session → record an outcome → confirm new evidence appears.

## Risks

| Risk | Mitigation |
|---|---|
| **Two philosophies collide:** 17C wants mastery scores; ADR-0001 refuses stored scores. | Decide in ADR-0001 before code. If a scalar is ever needed for UI, compute it at read time from evidence and label it as a summary, never as ground truth. |
| **Extraction quality.** LLMs invent edges and over-merge concepts. | Quote-or-drop, exact/alias merge only in v1, conservative creation, visible extraction runs, and a manual delete/merge path before any auditor pass. |
| **Extraction in the webview dies when the app closes.** | Runs are checkpointed in `extraction_runs`; resume on launch; make the Consolidate action explicit so the user expects a bounded job. |
| **Prompt bloat and cost.** | Fixed 800-token budget, at most 8 seed concepts, golden tests; the context panel exposes exactly what was injected. |
| **Tool-loop pressure.** | Plan tools must be cheap and synchronous; they write one line. Do not let them trigger model calls. Stage 1's tools fit the existing 3-round, 8-second limits. |
| **Session-format churn while the service migration is open.** | Add the phase variant in one place per reader and test round-trip; or land Stage 2 after the session migration step. |
| **Scope creep into the graph canvas, generated problems, or a UI rewrite.** | Stages 3–5 deliberately stop at tables and the picker. The canvas stays Phase 11; Stage 6 is explicitly unscheduled. |
| **Licensing.** | LearnHarness is AGPL-3.0; MathMate is MIT. Borrow design only. Do not copy source, prompts, or schemas verbatim. |

## Definition of done

- ADR-0001..0003 accepted and linked from `ARCHITECTURE.md`'s design-decisions section.
- Graph and plan data live under the injected base directory, survive restart, and are inspectable as plain files/SQLite.
- A new probe/teach session produces a plan tree and a phase divider; a consolidated session produces concepts, edges and evidence; the next turn's prompt contains a bounded learner-model block.
- Practice selection can target weak concepts from the graph and explain the choice.
- No behavior change when `graph_enabled` is off; legacy sessions and prompts are byte-identical in the golden tests.
- `cargo test` and `npm test` pass locally. No CI is added.
- `ARCHITECTURE.md`, `CHANGELOG.md`, and the roadmap's Phase 11/17C entries are updated to point at this plan and its supersessions.

## Open questions

1. **Probe default.** On for new projects only, or a global default after a trial period? Current plan: new projects with Socratic/Olympiad styles; revisit after use.
2. **Auditor pass.** When extraction volume or merge errors justify a second LLM pass, adopt LearnHarness's extractor→auditor split. Trigger: more than ~5% wrong merges in a manual review of 50 concepts.
3. **Embeddings.** v1 is lexical (FTS5) plus structural expansion. Add embeddings only if lexical seeding demonstrably misses relevant concepts.
4. **Cross-project graph.** Rows are project-scoped now. A global view is a query; decide the UX when there is more than one populated project.
5. **Compaction.** Plan ledgers are small. Compact only if a session exceeds ~500 ops.
6. **Mastery display.** If the UI needs a number, derive it from evidence in one function and state its inputs; do not persist it.
