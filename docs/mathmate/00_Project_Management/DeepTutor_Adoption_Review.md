# DeepTutor Adoption Review

**Status:** Proposed — no code changes made.
**Date:** 2026-10-31
**Scope:** Review [HKUDS/DeepTutor](https://github.com/HKUDS/DeepTutor) (v1.7.0, Apache-2.0) and identify patterns worth adopting in MathMate. Not a feature-parity exercise: DeepTutor is a multi-user Python/Next.js platform with modules, IM channels, and a RAG-engine ecosystem; MathMate is a single-user Tauri desktop tutor. Only mechanisms that improve tutoring quality, reliability, or cost are listed.

**Sources:** DeepTutor `README.md`, `AGENTS.md`, `docs-for-dev/ARCHITECTURE.md`, `docs-for-dev/EVENTS_AND_PROGRESS.md`, `docs-for-dev/PRACTICE.md`, `deeptutor/learning/mastery.py`, `deeptutor/services/session/selection_grounding.py`, `deeptutor/services/llm/usage_ledger.py`, and `deeptutor/capabilities/mastery/mode.py`, read from the `dev` branch on 2026-10-31.

---

## Verdict summary

| Priority | Area | Outcome |
|---|---|---|
| P1 | Turn durability | Persist in-progress turns so a crash or force-quit cannot lose the streamed answer |
| P1 | Practice | One question bank, an automatic mistake bank, and a daily review queue fed by quiz results |
| P1 | Mastery | Recency-weighted accuracy with a confidence cap instead of one unguarded `score` |
| P2 | Textbook citations | Verify quoted text against the indexed page and make page citations clickable |
| P2 | Usage | Persist per-call token usage in a ledger separate from conversations |
| P2 | Model capabilities | Declare tools/vision/reasoning per model instead of per provider |
| Pattern | Tutor modes | Enforce mode at tool-call time, not at tool-mount time |

None of these require adopting DeepTutor's runtime, modules, sandbox, auth, or RAG engines.

---

## P1 — Durable turn journal and replay

**DeepTutor:** every execution gets a per-turn `StreamBus`; events are persisted before adapters deliver them, consumers replay from a cursor, and recovery distinguishes an active lease from a lost worker. Submission identity prevents a reconnect from starting a second execution. See [`EVENTS_AND_PROGRESS.md`](https://github.com/HKUDS/DeepTutor/blob/dev/docs-for-dev/EVENTS_AND_PROGRESS.md) and [`turn_runtime.py`](https://github.com/HKUDS/DeepTutor/blob/dev/deeptutor/services/session/turn_runtime.py).

**Problem in MathMate.** The assistant message is appended only after the turn ends. `mathmate/src/stores/chatStore.ts:229-239` writes the completed message; error and cancel paths write a synthetic message (`:343`, `:480-530`). `SessionService::append` is crash-safe per write (`mathmate/src-tauri/src/services/session.rs:376-395`), but nothing is written during the stream. A force-quit, provider hang, or window close mid-turn loses all partial output, leaves the user message orphaned, and gives no way to tell an interrupted turn from one that never ran.

**Change.**

- Add `turn_id`, `status` (`running | completed | aborted | errored`), and a monotonically increasing `seq` to the persisted assistant turn.
- Flush the in-progress assistant message to JSONL on a short debounce (for example every 2 s and on each tool round boundary), then rewrite the terminal record with the final segments and status.
- On session load, surface an unfinished turn as interrupted and offer retry; never silently treat partial text as a completed answer.
- Keep the existing JSONL file format; no WebSocket, lease, or worker coordination is needed for a single desktop process.

**Verify.** Start a turn, kill the app during streaming, reopen the session: the partial assistant text is present, marked interrupted, and retry is offered exactly once. Abort and provider-error paths still persist their terminal status.

---

## P1 — Practice: mistake bank and daily review

**DeepTutor:** questions, attempts, and review state are separate records. New wrong answers enter the mistake bank automatically; objective items (single choice, multiple choice, true/false) auto-grade, while fill-in and short-answer self-grade. The scheduler is an explicitly documented SM-2-style cold start, not FSRS: `Again ≈ 1 day`, `Hard ×1.2`, `Good ≈ 3 days` on first or post-forget success, `Easy` longer, maximum interval 365 days; a wrong objective answer only permits `Again`; marking a question mastered pauses its schedule but keeps history; submissions are idempotent. See [`PRACTICE.md`](https://github.com/HKUDS/DeepTutor/blob/dev/docs-for-dev/PRACTICE.md).

**Problem in MathMate.** Quiz correctness is ephemeral component state (`mathmate/src/components/Quiz/MultipleChoice.tsx:19-42`, `FreeResponse.tsx:19-29`). Practice attempts store only `outcome`, `hints_used`, `elapsed_seconds`, and notes (`mathmate/src-tauri/src/services/problem_bank.rs:105-113`). There is no mistake bank, no per-question review state, and no path from an in-chat quiz result to practice.

**Change.**

- Persist every `<mathmate-quiz>` submission as a question + attempt record with `session_id`, `message_id`, `question_type`, `correct`, `hints_used`, and timestamp; keep the original evidence.
- Derive the mistake bank from wrong attempts; allow manual add/remove. Keep "mastered" as a pause flag, not deletion.
- Add `review_state(question_id, due_at, interval_days, ease, last_result)` and a due-today queue. Use the cold-start rules above; a wrong objective answer forces `Again`.
- Keep the roadmap's 4-button self-rating (`Again/Hard/Good/Easy`); objective answers determine correctness first.
- Make submission writes idempotent (`attempt_id` primary key) so retries cannot double-count.
- Defer import formats and analytics charts; the learning loop is the valuable part.

**Verify.** Answer a quiz wrong in chat: it appears in the mistake bank with a source link back to the message. After `Again`, it is due the next day. Marking it mastered removes it from the queue; unmarking restores it. Double-submitting increments exactly once.

---

## P1 — Mastery scoring with a confidence cap

**DeepTutor:** `compute_mastery` maps a knowledge point's attempt history to `0..1` using recency weights `(0.5, 0.7, 0.85, 0.95, 1.0)` over the last five attempts, capped at `0.5` after one attempt and `0.8` after two. It is deliberately one swappable function. See [`learning/mastery.py`](https://github.com/HKUDS/DeepTutor/blob/dev/deeptutor/learning/mastery.py).

**Problem in MathMate.** Memory rows carry a single `score REAL` with no attempt history (`mathmate/src-tauri/src/memory.rs:31-43`), and the planned 4-axis mastery item has no scoring policy. A single correct answer can currently produce a maximal score.

**Change.** Store per-concept attempts, not just an aggregate. Adopt the recency-weighted formula and confidence caps as the numeric policy inside the planned 4-axis work; keep it a pure function so it can later be replaced by an IRT/BKT model. Record mastery proposals from the evaluator as reviewable diffs rather than silently rewriting stored values.

**Verify.** Unit-test the policy: one correct attempt returns `0.5`; two returns at most `0.8`; a later wrong attempt lowers the score; recovery after early mistakes is rewarded. Wire the evaluator to write attempts, not a bare score.

---

## P2 — Verified textbook citations

**DeepTutor:** retrieval returns page-level citations, and `selection_grounding.py` projects selected Markdown to text conservatively, preserving code and math literals so re-parsing cannot erase a fabricated number or operator. See [`selection_grounding.py`](https://github.com/HKUDS/DeepTutor/blob/dev/deeptutor/services/session/selection_grounding.py).

**Problem in MathMate.** `search_textbook` already returns `page`, `snippet`, and `relevance_score` (`mathmate/src-tauri/src/tools/textbook_search.rs:109-130`), but `TEXTBOOK_INSTRUCTIONS` only tells the model to use the tool. The model's prose page numbers are unverified, the result is not clickable, and nothing checks that a quoted passage exists on the cited page.

**Change.**

- Return `{page, snippet, char_start, char_end}` from the tool.
- Add a static textbook-block rule: cite the page for any claim drawn from the textbook, using the tool's page number.
- Render a citation chip that opens the Book tab at that page.
- Before showing a quote as sourced, verify its normalized text exists in the indexed page. If it does not, render it as model text, not as a citation.
- Project selected text with math/code preserved, following the DeepTutor rule, instead of re-parsing it as Markdown.

**Verify.** Ask about a named theorem: the answer cites the correct page and the chip opens it. Inject a fake page number in a fixture; it is not shown as a verified citation. A quoted span with `\frac` survives normalization.

---

## P2 — Usage ledger

**DeepTutor:** each LLM call is recorded in a separate SQLite ledger keyed by `call_id`, with model, provider, status, estimated flag, prompt/completion/cache/reasoning token counts, duration, TTFT, and throughput. Prompts, responses, credentials, and endpoint URLs never enter it. See [`usage_ledger.py`](https://github.com/HKUDS/DeepTutor/blob/dev/deeptutor/services/llm/usage_ledger.py).

**Problem in MathMate.** Usage is parsed from OpenRouter, OpenAI-compatible, and Anthropic streams (`mathmate/src/lib/providers.ts:695-706`) and declared on the chunk type (`mathmate/src/lib/types.ts:138`), but no consumer exists. `ContextPanel` only estimates context size. Per-session and per-model spend are unknown.

**Change.** Add an `llm_calls` table under `~/.mathmate/` (call id, timestamp, model, provider, prompt/completion tokens, duration, TTFT). Persist from the stream's final usage chunk; do not store prompts. Surface per-turn and per-session totals in the Context panel or session view. Pricing can be added later from a cached model catalog.

**Verify.** Two turns on the same model produce two ledger rows; reopening the app preserves them. A provider that omits usage writes no row rather than a zero row. No prompt text is present in the database.

---

## P2 — Per-model capability flags

**DeepTutor:** model profiles expose per-model `Auto | Supported | Not supported` overrides for tool calling, image input, JSON output, and reasoning controls; capability gating prevents unsupported requests. See the configuration reference in the [README](https://github.com/HKUDS/DeepTutor#configuration-reference--config-files-under-datausersettings-jsonyaml).

**Problem in MathMate.** `ProviderConfig` contains only `models` and `default_model` (`mathmate/src-tauri/src/services/config.rs:22-34`). Vision has a single filter toggle; tool calling, reasoning, and structured output have no per-model declaration, so a non-tool model can receive tool schemas and a reasoning model can be sent unsupported fields.

**Change.** Add a per-model `capabilities` map with `tools`, `vision`, `reasoning`, and `json` (`auto | supported | unsupported`). Gate tool definitions, image parts, reasoning fields, and quiz-generation prompts on it. Default to `auto` and preserve current behavior when a capability is unknown.

**Verify.** Select a model marked `tools: unsupported`: the request omits tool schemas and the UI does not offer tool-dependent features. A vision-marked model still receives images. Existing providers with no capability map behave as today.

---

## Pattern — Mode enforcement at tool-call time

DeepTutor's mastery capability keeps one agent loop and makes the *mode* mutable state on a session (`outline`, `study`, `review`). Because tool schemas and the system prompt are assembled once before the first round, mode is enforced when a tool is called, not when it is mounted; a refusal names the tool that unlocks the mode. See [`capabilities/mastery/mode.py`](https://github.com/HKUDS/DeepTutor/blob/dev/deeptutor/capabilities/mastery/mode.py).

MathMate's olympiad coach currently replaces the prompt wholesale. If more tutor modes are added, use the same call-time gate rather than branching prompt assembly: mount the shared tool set, check the session's current mode in each mode-specific tool, and return an actionable refusal.

---

## Not adopting

Platform concerns that do not transfer to a single-user desktop app:

- Python/Next.js runtime, module wheels, Docker runner, bubblewrap sandbox, Redis/worker coordination — Tauri's process boundary and the existing path scope already cover the threat model.
- Partners, IM channels, multi-user auth, PocketBase — out of scope.
- RAG-engine zoo (LlamaIndex, PageIndex, GraphRAG, LightRAG, Kiwix, IMA, MarginNote) — the existing page index plus Synapse is the right local tradeoff. Revisit reasoning retrieval only if keyword search demonstrably fails on math notation.
- Notebook co-writer, video lessons, Manim animator, skills marketplace, plugin modules — feature sprawl; MathMate already has visualization primitives and MCP.
- Approval workflows for AI-generated learning-path revisions — prefer undoable diffs in a single-user app.
- Question import from xlsx/csv/tsv and practice analytics charts — the mistake bank and review queue matter more than ingestion surface.

---

## Suggested sequencing

1. P1 turn durability — the only item that prevents data loss.
2. P1 practice mistake bank + review queue — feeds mastery and makes quiz results useful.
3. P1 mastery scoring policy — small, and it unblocks 17C/17D.
4. P2 textbook citation verification and Book-tab jump.
5. P2 usage ledger.
6. P2 per-model capability flags.
7. Pattern: call-time mode gating, only when a second tutor mode ships.

Items 1–3 touch persistence and should land with migrations or load-time compatibility tests. Items 4–6 are additive.

---

## References

- Repository: <https://github.com/HKUDS/DeepTutor>
- Architecture: <https://github.com/HKUDS/DeepTutor/blob/dev/docs-for-dev/ARCHITECTURE.md>
- Events and durable replay: <https://github.com/HKUDS/DeepTutor/blob/dev/docs-for-dev/EVENTS_AND_PROGRESS.md>
- Practice, mistake bank, review scheduling: <https://github.com/HKUDS/DeepTutor/blob/dev/docs-for-dev/PRACTICE.md>
- Mastery policy: <https://github.com/HKUDS/DeepTutor/blob/dev/deeptutor/learning/mastery.py>
- Selection grounding: <https://github.com/HKUDS/DeepTutor/blob/dev/deeptutor/services/session/selection_grounding.py>
- Usage ledger: <https://github.com/HKUDS/DeepTutor/blob/dev/deeptutor/services/llm/usage_ledger.py>
- Mode gating: <https://github.com/HKUDS/DeepTutor/blob/dev/deeptutor/capabilities/mastery/mode.py>
