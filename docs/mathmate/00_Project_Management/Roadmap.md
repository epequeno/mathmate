# MathMate Roadmap

**Single source of truth for planned work.** Nothing else in the repo describes what is next; the stale pre-Tauri queue that used to live at `docs/mathmate/Roadmap.md` was deleted on 2026-11-01.

**How to use this file**

1. Work §1 top-down. Every item names the files, the fix, and the acceptance test it must land with.
2. Land one item per commit. Tick its checkbox here, add a `CHANGELOG.md` line, and add a dev-log entry in `03_Dev_Logs/`.
3. §2–§9 are backlog, not approved execution. An item moves into §1 only when it is scheduled.
4. Shipped phases keep a one-line summary plus a link to the implementation doc in `archive/`. Do not re-expand them here.

Legend: ✅ shipped · ⬜ open · 💤 deferred · *(no plan yet)* means no implementation doc exists.

---

## 1. Now — Phase 19: correctness & data integrity

A static call-path audit on 2026-10-31 found that several shipped features are not wired end to end, and that some persistence paths can lose data or silently hide it. **This is a defect queue, not feature work.** No code was changed during the audit; the findings were re-confirmed against `main` on 2026-11-01.

Every fix lands with the acceptance test named in its section. The app was not runnable in the audit environment (frontend deps absent; `cargo test` blocked by missing `dbus-1.pc`), so treat line numbers as orientation, re-locate symbols before editing.

| # | Priority | Area | Status |
|---|---|---|---|
| 19A | P1 | Textbook download + ID derivation | ⬜ |
| 19B | P1 | Unicode-safe textbook search | ⬜ |
| 19C | P1 | Active vault is authoritative | ⬜ |
| 19D | P1 | Widget segments + hint-ladder persistence | ⬜ |
| 19E | P1 | Anthropic streaming | ⬜ |
| 19F | P1/P2 | Atomic writes, visible corruption | ⬜ |
| 19G | P2 | Rename only the active session | ⬜ |
| 19H | P2 | Consolidate session lifecycle | ⬜ |
| 19I | P2 | Command-contract guards | ⬜ |
| 19J | P3 | Cleanup | ⬜ |

**Execution order:** 19A–19B (textbook core) → 19C–19E (vault/segment/provider contracts) → 19F (durability) → 19G–19H (session lifecycle) → 19I (guards) → 19J (opportunistic).

### 19A — Textbook download and ID derivation (P1)

**Failure.** A catalog download reports success but never attaches the PDF to the project, and textbook indexing is never enabled.

- `src/lib/api/textbook.ts:88-89` sends `{ catalogId, format }`. The Rust command takes `catalog_id` and `project_id` (`src-tauri/src/lib.rs:653-656`); it writes `project.textbook_path` only when `project_id` is present (`:662-669`).
- All call sites pass only the id: `src/pages/LibraryPage.tsx:116`, `src/components/TextbookCatalog.tsx:99`, `src/components/TextbookDetailsPanel.tsx:30`. They then report “downloaded successfully,” but the Book tab still sees no textbook.
- `textbook.ts:145-146` sends `{ path }` for `derive_textbook_id`, whose Rust parameter is `pdf_path`; Tauri's camelCase argument mapping therefore requires `pdfPath` (`lib.rs:698-700`). `BookPage.tsx:82-88` swallows the rejection, `textbookId` stays `null`, and `PdfViewer.tsx:140-145` permanently disables `useTextbookIndexer`.

**Fix.**

- Change the wrapper to `download(catalogId: string, projectId?: string)` and invoke `{ catalogId, projectId }`. Either implement `format` in Rust (it currently only downloads PDFs) or remove it from the TS signature.
- Pass `currentProject?.id` at all three call sites; keep the post-download `loadProjects()` so the new `textbook_path` reaches the UI.
- Change `deriveId(pdfPath: string)` and invoke `{ pdfPath }`; surface a failure in `BookPage` instead of an empty `.catch`.
- Add a wrapper contract test or command-signature check that catches wrong keys. `scripts/check-api-commands.mjs` only compares `@command:` annotations (77/77 passes despite these two defects), so it cannot catch this class of bug — see 19I.

**Acceptance.** Downloading into a project sets `textbook_path`, the Book tab opens the PDF, `deriveId` returns the 24-char id, and the indexer transitions out of disabled. A deliberately wrong key fails the new contract test.

### 19B — Unicode-safe textbook search (P1)

**Failure.** `search_textbook` can panic on ordinary math/non-ASCII page text.

- `src-tauri/src/textbook_index.rs:230` slices `&text_lower[..text_lower.len().min(200)]`; byte 200 is not guaranteed to be a UTF-8 boundary.
- `textbook_index.rs:262-281` finds byte offsets in `text_lower` and then applies `start`/`end` to the original `text`. Lowercasing can change byte length (for example `İ`), and `best_pos + 200` can split a code point even when the lowercased text is well-formed.

**Fix.**

- Replace the fixed byte prefix with a char-boundary-safe prefix (`floor_char_boundary`/`char_indices`) when computing the heading bonus.
- Compute the snippet around the match using character-boundary offsets from the same string that is sliced. Do not reuse offsets from a separately lowercased copy unless a boundary map is built.
- Add `textbook_index` tests with `α`, `∫`, and `İ` near byte 200, plus a query that matches after a multibyte prefix; assert no panic and a valid snippet.

**Acceptance.** Search returns results for a page containing multibyte text, with a snippet that starts/ends on char boundaries and points at the matching region.

### 19C — Make the active vault authoritative (P1)

**Failure.** Multi-vault UI and backend disagree; adding or switching a vault can leave tools on the old vault, and removing a vault can leave its path authorized.

- `src-tauri/src/services/path.rs:171-173` builds allowed roots from the deprecated `project.vault_path` only; `project.vaults` and `active_vault_id` are ignored.
- `lib.rs:322-363` (`set_active_vault`, `add_vault`) mutates `vaults`/`active_vault_id` and never updates `vault_path`.
- `lib.rs:731-734` resolves the tool vault from `p.vault_path`, so built-in vault tools keep using the original vault after a switch.
- `src/pages/PracticePage.tsx:262` writes attempt notes to `project.vaults[0]`, not the active vault.

**Fix.**

- Use `project::active_vault(project)` (`src-tauri/src/project.rs:51`) wherever the backend needs the current vault (tool execution, write targets, Synapse start).
- Build allowed roots from every `project.vaults[].path` (plus the textbook path); then removing a vault automatically removes its root. Keep the fixed `~/.mathmate` roots for sessions/projects.
- Migrate the five vault-mutating commands in `lib.rs` (or at least their reads) through `ProjectService`/`migrate_project`; do not let one layer update `vaults` while another reads `vault_path`.
- In `PracticePage`, resolve `active_vault_id` with `vault_path` only as a legacy fallback.
- Add Rust tests: create project with V1, add V2, switch to V2, then `scan`/`read_note`/`execute_tool` use V2; remove V1 and confirm V1 is denied.

**Acceptance.** The vault used by UI and tools follows `active_vault_id`; a newly added vault is readable/writable without restarting; a removed vault is no longer an allowed root.

### 19D — Persist widget segments and hint-ladder state (P1)

**Failure.** The frontend can construct `hint-ladder` and `proof-critique` segments that Rust cannot deserialize, and hint updates are never saved.

- `src/lib/types.ts:48-57` adds `hint-ladder` and `proof-critique` to `MessageSegment`.
- `src-tauri/src/services/session.rs:85-101` `SegmentKind` has only `thinking`, `tool_call`, `tool_result`, and `content`. `append_message` deserializes `Message`, so an unknown tag fails before persistence.
- `/problem` builds a hint-ladder segment (`src/stores/commandStore.ts:53-69`); the critique panel appends a proof-critique segment (`src/components/chat/ProofCritiquePanel.tsx:174-192`). Both paths are therefore broken.
- `src/components/chat/AssistantBubble.tsx:94-107` updates hint state by mutating `message.segments` and explicitly notes that this “would trigger a session save” but does not. Reload loses the state, and the mutation may not re-render.

**Fix.**

- Add `SegmentKind::HintLadder` and `SegmentKind::ProofCritique` in Rust with the exact JSON field names the frontend uses. `hintsRevealed`/`hintsUsed` are camelCase in `types.ts` while existing segment fields are snake_case; use explicit `#[serde(rename = "...")]` or change the TS shape deliberately in one migration.
- Add a narrow persistence command for segment updates (for example `update_message_segment(session_id, message_id, segment)`) or rewrite the owning message through `SessionService`. Never mutate a React prop as the save path.
- Keep `adaptLegacyMessage` working for sessions without these segments.
- Add round-trip tests: append each widget, load the session, assert all fields; update hint reveal/outcome, reload, assert the new values.

**Acceptance.** `/problem` and proof critique survive a session reload; revealing a hint, marking solved/stuck, and editing the attempt persist; malformed/unknown segment tags are rejected with a typed error instead of a silently skipped line.

### 19E — Wire Anthropic streaming (P1)

**Failure.** Anthropic-native streaming returns no content.

- `src/lib/providers.ts:437-470` builds the Anthropic request, but the stream loop at `:560-589` only accepts OpenAI `data:` frames and calls `parseOpenAIFrame`.
- `parseAnthropicFrame` (`providers.ts:276`) is referenced only from `providers.anthropic.test.ts`; `readSSEFrames` (`providers.ts:68`) is also unused in production.
- Anthropic events use `type` and have no `choices`, so the loop ignores every frame and finishes with an empty response.

**Fix.**

- Branch on `wireVariant` in `streamChat`: for `anthropic_native`, create an `AnthropicParseState`, consume `readSSEFrames` (or the equivalent event/data splitter), call `parseAnthropicFrame` with the event and data, and yield its chunks. Preserve `message_start`/`message_delta` usage and `message_stop` completion.
- For the OpenAI path, keep the current parser but use the same frame reader so `data:` handling is not duplicated.
- Add a `streamChat` test that mocks `fetch` with an Anthropic SSE body and asserts text, thinking, tool-call deltas, usage, and done. Keep the existing parser unit tests.

**Acceptance.** A direct Anthropic provider streams text/thinking/tool calls identically to the OpenAI path under mocked responses; the current OpenAI tests still pass.

### 19F — Atomic writes and visible corruption (P1/P2)

**Failure.** Project/config writes can truncate on crash, and parse failures are silently converted into missing data or defaults.

- `src-tauri/src/services/project.rs:98-103` writes `projects/<id>.json` with a plain `fs::write`; `list_dir` at `:118-127` silently skips any file that fails to parse. A partial project write makes the project disappear from the UI while its sessions remain on disk.
- `src-tauri/src/services/config.rs:247-252` writes `models.json` directly; on parse error it overwrites the file with defaults (`:236-243`), silently discarding stored provider API keys. `config.json` has a backup path (`:264-273`) but still uses a direct write at `:277-282`.
- `ProblemBankService::save_attempt` also uses a direct write and has no corruption policy.

**Fix.**

- Add one shared atomic-write helper (temp file in the same directory, write, `sync_all`, rename) and use it for projects, config/models, attempts, and any legacy writes that survive 19H.
- Do not silently skip corrupt project JSON. Return a typed error containing the path, or collect corrupt-file warnings and surface them in the UI. At minimum, never turn a parse failure into “no projects.”
- Before replacing a corrupt `models.json`, copy it to `models.json.bak` and keep the keys recoverable; log the path. Prefer returning a recoverable error over silently resetting to defaults.
- Add tests: malformed project JSON is reported (not omitted); malformed `models.json` produces a backup and preserves the original bytes; the atomic helper leaves the old file intact when the write is interrupted.

**Acceptance.** A crash or corrupt JSON cannot silently delete a project or stored API keys; failures are visible and recoverable.

### 19G — Rename only the active session (P2)

**Failure.** Renaming a non-open session replaces the active chat.

- `src/stores/chatStore.ts:612-616` unconditionally sets `currentSession: updated`, unlike `archiveSession`, `deleteSession`, and `purgeSession`.
- `src/pages/SessionManagerPage.tsx:140-145` can rename any selected row, independent of the active session. The result is session B as `currentSession` while `model`, `provider`, `currentProject`, and `last_session.json` still describe A.

**Fix.** Guard the update with `currentSession?.header.id === sessionId`; always refresh the session list. Add a store test that renames B while A is current and asserts A remains current with its model/provider.

**Acceptance.** Renaming a non-current session updates the list only; renaming the current session updates the header in place.

### 19H — Consolidate session lifecycle and persistence (P2, structural)

**Failure.** Session creation, project synchronization, model/provider resolution, and hint generation are duplicated with small divergences. The service-layer migration is still pending, so session/project logic has two implementations.

- `chatStore.newSession` (`:184-212`) and the lazy create in `sendMessage` (`:257-279`) build the same header/persist sequence with different project fallbacks.
- `restoreLastSession` (`:137-162`) and `openSession` (`:165-182`) duplicate the project-sync block.
- Model/provider resolution appears in `AssistantBubble.tsx:109-114`, `ProofCritiquePanel.tsx:154-157`, `PracticePage.tsx:205-209`, and `chatStore.ts:185-187`/`:259-261`.
- Hint generation/outcome handling is duplicated between `AssistantBubble` and `PracticePage`.
- Rust still has two persistence stacks: `services/session.rs` appends with `sync_all` (`:380-407`), while legacy `session.rs` appends without it (`:207-229`); `ProjectService::delete_cascade` still calls `crate::session::delete_sessions_for_project` (`services/project.rs:251-265`). [`Implementation_ServiceLayerCompletion.md`](../Implementation_ServiceLayerCompletion.md) already plans the cleanup.

**Fix.**

- Execute [`Implementation_ServiceLayerCompletion.md`](../Implementation_ServiceLayerCompletion.md) steps 1–3 and 5: delete dead `config.rs`, `images.rs`, `problem_bank.rs`; move `delete_sessions_for_project` and the wrap-up session read into `SessionService`; route the five direct `crate::project::*` commands and `tools/textbook_search.rs` through the project service. Then remove `crate::session::*` / `crate::project::*` cross-layer calls.
- Extract `resolveModelProvider()`, `ensureSession(projectId?)`, and `applySession()` in the chat store; use them from both normal send and restore/open paths.
- Extract a `useHintLadder` hook for generate/update/outcome so `AssistantBubble` and `PracticePage` stop carrying separate copies.
- Break `PracticePage` into a picker hook, a countdown-timer hook, and an attempt-recording hook; keep the JSX as composition.

**Acceptance.** One session append implementation; no `crate::session::*` or `crate::project::*` references outside the replacement module; a rename test and a session-creation test cover the shared helpers; `PracticePage` behavior is unchanged.

### 19I — Strengthen command-contract guards (P2)

**Failure.** The build checks verify presence, not correctness, so wrapper drift ships.

- `scripts/check-api-commands.mjs` only compares `#[tauri::command]` function names with `@command:` annotations. It reports 77/77 while `download_free_textbook` and `derive_textbook_id` have wrong argument keys.
- `scripts/check-ts-types.mjs` only checks that generated files exist and contain the ts-rs header; it does not check freshness or that any source imports them. `src/lib/types-generated/` is unused, and `src/lib/types.ts` is the hand-maintained duplicate that diverges (custom segments, `flags` value type, `hints_used`/`solved` missing from the generated `SessionHeader`).
- `src/lib/api/models.ts` and `unknown.ts` are unused generated wrappers with incorrect `void` return types; `src/lib/tauri.ts` is unused.

**Fix.**

- Add a command-shape check that compares each wrapper's argument keys and result type against the Rust command signature (or generate the wrappers from a single manifest). At minimum add explicit contract tests for the non-obvious commands: `download_free_textbook`, `derive_textbook_id`, `save_problem_attempt_note`, `get_attempt_stats`, and the five vault mutators.
- Either import the ts-rs generated types everywhere and delete the hand-written duplicates, or delete `types-generated/` and stop advertising it as the contract. If keeping ts-rs, run generation in CI and fail on a diff.
- Remove `Models`/`Unknown`/`lib/tauri.ts` or wire and type them correctly; do not leave dead wrappers that look authoritative.

**Acceptance.** Renaming `pdf_path` in Rust without updating the wrapper fails a check; omitting `projectId` from the download wrapper fails; generated types are either consumed or absent.

### 19J — Cleanup after the fixes (P3)

- [ ] Remove the unused exact-duplicate CSS copies `src/components/ChatMessage.module.css` and `src/components/Sidebar.module.css` (771 lines; the subdirectory copies are the ones imported).
- [ ] Remove `src/lib/renderMath.ts`, `src/lib/tauri.ts`, and `src/lib/types-generated/` if 19I deletes or replaces them; remove the dead `models`/`unknown` API wrappers.
- [ ] Delete the dead legacy `config.rs`, `images.rs`, and `problem_bank.rs` as part of 19H; do not keep `#![allow(dead_code)]` as a permanent state.
- [ ] Do not fold the inline-style migration into this phase. `scripts/check-inline-styles.mjs` reports 346 large inline style objects in 74 JSX files; that is real UI debt but not a correctness issue.

---

## 2. Next — Phase 17: pedagogical guardrails

Evidence-driven changes grounded in the 2024–2026 literature on AI in education. The central finding: unguarded AI access degrades learning — students complete tasks faster but perform worse without the tool, and don't perceive the decline ([Bastani et al., 2025](https://www.pnas.org/doi/10.1073/pnas.2422633122); [Lehmann et al., 2024](https://arxiv.org/abs/2409.09047); [Stanford SCALE, 2026](https://scale.stanford.edu/sites/default/files/The%20Evidence%20Base%20on%20AI%20in%20K-12%20Report.pdf)). The difference between harmful and helpful AI tutoring is design — guardrails that scaffold rather than substitute.

> **Research basis:** the full review lives outside the repo (`~/Dropbox/eapsoftware-research/MathMate/pedagogical-research/AI-LLMs-Education-Research-Review.md`). Summary: README § Pedagogical Foundation.
>
> **December 2026 update:** [`AI_Education_Research_Update_2026-12.md`](AI_Education_Research_Update_2026-12.md) adds math-specific stratified meta-analytic, classroom-trial, answer-leakage, engagement, and teacher-mediation evidence. Key implications for 17B–17E: enforce hint ceilings and answer-withholding outside the prompt, target misconceptions, make unassisted/proctored/delayed checks the primary outcome, and avoid measuring platform mastery or preference as learning.

**Status:** 17A shipped; 17B–17E open. No implementation docs were ever written for these (the links the previous roadmap carried pointed at files that do not exist) — write one before starting an item.

### 17A — Default system prompt guardrails

- [x] **Pedagogical instructions in `SYSTEM_INSTRUCTIONS`** (`lib/turn/prompt.ts`): ask what the student has tried, prefer guiding questions, give the next step rather than the full solution, explain *why* a step works, show steps explicitly and flag uncertainty, answer conceptual questions directly. Before this the prompt said only "Answer as a clear math tutor" — functionally the harmful GPT Base arm in Bastani et al.
- [ ] **Attempt-aware response calibration**: when context shows the student has already attempted the problem (hint ladder, practice session), give more direct help; otherwise scaffold first.
- [ ] **Guardrail A/B test harness**: guarded vs. unguarded responses on a fixed problem set, measuring response type (full solution vs. hint/guide), step visibility, and performance on an unassisted follow-up check.

**Research support:** Bastani et al. — guardrails that avoid giving answers "essentially eradicated" the crutch effect. Kakarla et al. — tutors should guide, not correct. Favero et al. — "intentional, transparent, and critically informed use" empowers rather than diminishes.

### 17B — Hint ladder as the default for problem-solving

The hint ladder is opt-in (`/problem` or `<mathmate-quiz>`). The research says the default mode of use matters most, and prompt-only redirects are not a reliable enforcement mechanism.

- [ ] **Problem detection + hint-ladder redirect**: when the AI detects a problem-solving request, offer the hint ladder rather than a full solution. Soft redirect via system prompt — not a hard gate.
- [ ] **"Walk me through it" UI affordance**: a chat-input button that switches the next turn into hint-ladder mode for a pasted problem.
- [ ] **Graduated hint withdrawal**: reduce hint verbosity on repeat topics as mastery rises (needs 17C).
- [ ] **Enforced per-turn help ceiling**: compute the maximum permitted hint rung in a non-LLM policy core from trusted state only (attempt status, hint-ladder rung, mastery/check-in mode). Prompt-only guardrails leak under adversarial pressure (up to 70–83% in ACL 2026); the ceiling must not be raisable by student text.
- [ ] **Embedded post-mistake support**: surface graduated hints automatically after a wrong practice/quiz attempt instead of requiring the student to open the chat. Khanmigo was messaged in only 17% of mistake sessions; NUMI's embedded post-mistake walkthroughs improved recovery.
- [ ] **Over-blocking budget**: measure refusal/revise rates; prefer revise over block, and keep help available. Students route around excessive guardrail friction (optional-guardrail evidence; Pisan 2026).

**Research support:** Bastani et al. — the default mode of use determines harm. Lehmann et al. — substitution is the harmful mode, complement the beneficial one. Stadler et al. — "easier doesn't mean better." Kuznetsov (Nov 2026 preprint) — passive hint guardrails blocked harm without transfer; productive-friction architectures did better. ACL 2026 — prompt-only withholding fails under adversarial students. Khanmigo two-year and NUMI trials (2026) — engagement/embedded structure are the bottleneck. SCALE Nov 2026 — proactive/attempt-first timing evidence is mixed; test rather than assume.

### 17C — Mastery tracking & adaptive scaffolding

`memory.rs` stores arbitrary text memories with FTS5 search and a flat `learner_profile` key-value table; it tracks no per-topic mastery or struggle history.

- [ ] **Mastery evidence schema**: follow ADR-0001 — store per-concept evidence and attempts (including hints needed, unassisted/delayed outcomes) rather than a stored mastery scalar; derive mastery on read and label any UI summary as a derived summary. See 18C for the scoring policy.
- [ ] **Post-session mastery evaluation**: extend `wrapup.rs` to score concepts from the transcript and append evidence rows to the concept ledger; derive mastery deltas for the study log rather than writing a stored scalar.
- [ ] **Adaptive hint ladder difficulty**: feed mastery scores into hint generation — more scaffolding for weak topics, less for mastered ones.
- [ ] **Spaced repetition of helped problems**: re-surface problems the student previously needed hints on, at increasing intervals (SM-2). Shares its scheduler with §5 flashcards and 18B.
- [ ] **Separate platform mastery from durable mastery**: do not treat a 3-correct-in-a-row streak or assisted accuracy as mastery. Derive mastery from evidence including delayed/unassisted outcomes (ADR-0001). NUMI (2026) found mastery streaks raised platform success but not delayed learning.
- [ ] **Misconception-targeted hint generation**: use the specific wrong answer/misconception, prior-failure streak, and partial-understanding-vs-slip signal to select hints. LLM hints improved next-attempt correction (OR 1.15) and the next unassisted problem (OR 1.07) for low-prior-knowledge students and matched teacher-written hints (Worden et al., 21,692-student RCT, Dec 2026).
- [ ] **Adapt support level, not just task difficulty**: vary scaffolding/guidance before changing item difficulty. Isolated difficulty adaptation showed no benefit in a grade-2 field experiment (Sibley 2026); adaptive support for weaker learners is the better hypothesis to test.

**Research support:** Bastani et al. — low prior knowledge students are most at risk. Lehmann et al. — AI widened achievement gaps for low prior knowledge. Stanford SCALE — "gains weaken or disappear when AI access is removed." Kuznetsov (2026 preprint) — productive-friction architectures (unaided mastery gating, teachable agents, Socratic Pólya scaffolding, human oversight) produced durable gains; passive hint guardrails did not. Worden et al. (Dec 2026) — misconception-targeted hints help the lowest-prior-knowledge students most. Sibley et al. (2026) — task-difficulty adaptation alone was null; support adaptation remains to test.

### 17D — Unassisted check-ins

The perception gap (Bastani et al., Yu et al.) is the most dangerous finding: students don't know they're learning less.

- [ ] **"Practice without hints" mode**: quiz/practice session with the hint ladder disabled; the AI verifies only after submission. Reuses quiz + problem bank.
- [ ] **Assisted vs. unassisted dashboard**: track and display both per topic (needs 17C).
- [ ] **Perception-gap nudge**: after a session, if unassisted performance trails assisted on the same topic, prompt the student to practise that topic without hints.
- [ ] **No-AI/proctored and delayed checks as the primary outcome**: use closed-resource and delayed items, and report assisted vs unassisted correctness, time-on-task, and mental effort. Live-tool math gains shrink to null on explicit closed-resource exams (Kuznetsov 2026 preprint), and ALEKS data showed proctored retention odds falling ~25% while non-proctored assessment rose (Rismanchian 2026).
- [ ] **Prediction/calibration before check-in**: ask the student to predict their unassisted score before a retrieval/proctored check, then show the gap. Addresses the speedup illusion and is an untested hypothesis from the math scoping review (Haidar & Sari 2026).
- [ ] **Plan-before-AI and accuracy-graded verification**: test a short planning prompt before the first AI query, and grade verification of AI output for *accuracy* rather than completion. Students are often wrong when judging correctness; both are low-cost hypotheses from the math scoping review.
- [ ] **Do not use platform mastery or student preference as the learning metric**: NBER mastery streaks did not improve delayed learning; students preferred directive AI roles that produced weaker mathematical modelling performance (Zhu et al. 2026); student satisfaction and mental effort can improve while metacognition/transfer stagnates (Çetin Dec 2026 umbrella review).

**Research support:** Bastani et al. — students were "overly optimistic" about how much they'd learned. Yu et al. — the "speedup illusion". Stanford SCALE — "tools designed to foster independent reasoning are more likely to support durable learning." Kuznetsov (2026 preprint) — unassisted transfer is the discriminating outcome; naive meta-analysis inflated closed-resource learning by 0.26–0.29 SD. Rismanchian et al. (2026) — 3.2M ALEKS interactions show population-level offloading after ChatGPT. Çetin (Dec 2026) — meta-analytic effects shrink when unassisted/objective/bias-adjusted measures are used.

### 17E — AI error awareness

Bastani et al. found GPT-4 made errors 49% of the time on math problems. Visible reasoning helps, but nothing flags a likely error or prompts verification.

- [ ] **Step-by-step verification prompt**: instruct the model to show each step and flag uncertainty ("I'm not fully confident in this step — verify the algebra").
- [ ] **"Check my work" tool**: a tool the student can invoke to verify a specific step or the whole solution, rather than trusting the first output. (Overlaps §6 "Math answer quality"; build the tool once.)
- [ ] **Deterministic answer/solution-leakage guard**: when a hint or withholding mode is active, run math-equivalence/full-solution detection on candidate output (reuse `calculate`/mathjs or a symbolic check) plus output-admission screening; treat worked-solution/textbook context as an access decision separate from permission to disclose the answer. ACL 2026 found 70–83% answer leakage under adversarial students; SocraGate (2026) and Strong Solvers (JCDL 2026) show prompt-only withholding and private-solution access are not reliable.
- [ ] **Adversarial-student and over-help test suite**: script direct requests, emotional threat, intentional wrong answers, contextual manipulation, interpersonal influence, and request shaping; also check the over-help ladder (naming the exact bug in prose, partial code/signatures, fabricated citations). Include deterministic checks plus an LLM judge; prefer revise over block (Pisan 2026).
- [ ] **Fallibility transparency cue (test, don't assume)**: optional "AI can make mistakes — verify the reasoning" notice. A 252-student ITS experiment (Nagashima 2026) increased help-seeking with no change in errors/time, but had no learning outcome and used hard-coded hints; A/B it with verification affordances.

**Research support:** Bastani et al. — students either couldn't detect errors or didn't bother checking; GPT-4 made errors in 49% of math interactions. Favero et al. — over-reliance leads to "cognitive atrophy". Eedi/DeepMind (2026) — supervised AI error rates can match human tutors, but supervision is costly. Pisan (2026) — prompt instructions are necessary but not sufficient; withhold via an external per-turn contract. Nagashima et al. (2026) — a simple fallibility warning shifts help-seeking but not yet proven to improve learning.

---

## 3. Proposed — Phase 18: DeepTutor adoption candidates *(not approved)*

Findings from the 2026-10-31 review of [HKUDS/DeepTutor](https://github.com/HKUDS/DeepTutor) v1.7.0 (Apache-2.0). Full evidence, change sketches, and verification steps: [`DeepTutor_Adoption_Review.md`](DeepTutor_Adoption_Review.md). Each needs its own implementation doc before it enters §1. DeepTutor's platform (auth, IM partners, module wheels, Docker sandbox, RAG engines) is explicitly not adopted.

**Gate:** land 19A–19F before any item here; 19G–19I before any item that touches sessions, vaults, or commands.

### 18A — Durable turn journal & replay
- [ ] **Persist in-progress turns**: add `turn_id`, `status`, `seq` to assistant turns; flush partial segments on a debounce and at tool-round boundaries; on load mark unfinished turns interrupted and offer retry. Today the assistant message is written only after completion, cancel, or error (`chatStore.ts:229-239`, `:343`), so a crash mid-stream loses the answer.

### 18B — Mistake bank & daily review
- [ ] **Persist quiz submissions**: record every `<mathmate-quiz>` answer with question id, type, correctness, hints used, and source message. Correctness is component-local today.
- [ ] **Mistake bank**: derive wrong answers automatically; support manual add/remove and a `mastered` pause that keeps history.
- [ ] **Review scheduler**: `review_state` + due-today queue using DeepTutor's SM-2 cold start (`Again ≈ 1d`, `Hard ×1.2`, `Good ≈ 3d`, `Easy` longer, 365-day cap, wrong objective answer forces `Again`). Shares the scheduler with §5 flashcards.
- [ ] **Misconception-aware hint/feedback link**: store wrong-answer/distractor/misconception context and recent-attempt streak; use it to pick hints and review items. Target low-prior-knowledge and partial-understanding errors rather than generic "incorrect"; LLM hints matched teacher-written hints in a 21,692-student RCT (Worden Dec 2026). Do not optimize for immediate revision alone — feedback style can trade within-skill gains against across-skill performance (Worden AIED 2026).
- [ ] **Idempotent submission**: key attempts so retries cannot double-count.

### 18C — Mastery scoring policy
- [ ] **Recency-weighted accuracy with confidence cap**: store per-concept attempts; score with weights `(0.5, 0.7, 0.85, 0.95, 1.0)` over the last five, capped at `0.5` after one attempt and `0.8` after two. Replaces an unguarded single `score`; computed from 17C's evidence ledger per ADR-0001; one pure function.
- [ ] **Evidence includes unassisted and delayed outcomes**: weight/annotate mastery evidence from closed-resource, delayed, and transfer items separately from assisted practice; productive-friction architectures (unaided mastery gating, teachable agents, Socratic scaffolding, human oversight) were associated with durable gains while passive hint guardrails were not (Kuznetsov 2026 preprint). Keep the derivation auditable per ADR-0001.

### 18D — Verified textbook citations
- [ ] **Page citation contract**: return `{page, snippet, char_start, char_end}` from `search_textbook`; require page citations in `TEXTBOOK_INSTRUCTIONS`.
- [ ] **Verified quote rendering**: check a quoted passage exists on the indexed page before rendering it as sourced; otherwise render as model text.
- [ ] **Citation chip**: opens the Book tab at the cited page.
- [ ] **Selection projection**: preserve math/code literals when projecting selected text, so normalization cannot erase a fabricated number.

### 18E — Usage ledger
- [ ] **Per-call accounting**: persist model, provider, prompt/completion/cache/reasoning tokens, duration, and TTFT in an `llm_calls` table under `~/.mathmate/`. Usage is parsed (`providers.ts:695-706`) but never stored; surface per-turn and per-session totals.
- [ ] **Learning-process telemetry**: log hint tiers, guardrail revise/block events, time-on-task/mental effort, assisted vs unassisted outcomes, and augmentation-vs-automation usage signals for evaluation. Keep prompts, personal content, and attention/behavior signals out; task-level process data only (AIED 2026 privacy-boundary survey).

### 18F — Per-model capability flags
- [ ] **Capability map**: `tools`, `vision`, `reasoning`, `json` (`auto | supported | unsupported`) per model; gate tool schemas, image parts, and reasoning fields. `ProviderConfig` declares none today (`src-tauri/src/services/config.rs:22-34`).

### 18G — Call-time mode gating *(pattern; only when a second tutor mode ships)*
- [ ] **Enforce mode in the tool, not the mount**: tool schemas and the system prompt are assembled once per turn, so a mutable tutor mode must be checked when a mode-specific tool runs. Return a refusal that names the mode-switch tool.

---

## 4. Proposed — Phase 20: shared multiplayer sessions *(not approved)*

Findings from the 2026-12-21 review of [Pi Roam](https://pi.dev/roam) and the Earendil Pi family. Full evidence, architecture, threat model, and component decisions: [`PiRoam_Adoption_Review.md`](PiRoam_Adoption_Review.md). MathMate's own local-first session/turn pipeline is kept; Pi Roam's roles/ticks, invite links, shared log/replay, and teacher approval ideas are borrowed. Pi Roam plugins, Chord/Pi Durable runtime adoption, Pi AI, and the coding-agent SDK are not adopted.

**Pedagogy note (Dec 2026):** [`AI_Education_Research_Update_2026-12.md`](AI_Education_Research_Update_2026-12.md) supports structured teacher/peer mediation (Eedi/DeepMind 2026 supervised AI matched human near transfer; Sierra Leone teacher-led pair program +0.26 SD) but warns that shallow teacher-facing AI can reduce student motivation/confidence (Sungu 2026) and that AI persistence on hard problems came with higher stress than human tutoring (Cambridge/BJET 2026). Build 20B/20C as human-on-the-loop support, with session-scoped privacy and motivation/affect checks.

**Gate:** land 19D, 19F, and 19H plus 18A (durable turn journal) before starting; write an implementation doc and an ADR for the room/session schema and WS protocol before any item enters §1. Each item needs acceptance tests for role enforcement, replay, and privacy.

### 20A — Local read-only room
- [ ] **Room server + guest page**: Rust axum loopback server (same token model as `book_stream.rs`) serving a separate guest web page with snapshot + live transcript replay. Host webview bridges turn events to the room server; host streams current turn state to late joiners.
- [ ] **Author/role session model**: optional author identity and role on persisted messages plus an append-only room event log (`seq`, actor, kind, payload); legacy sessions remain valid.
- [ ] **Invites and revocation**: role-bound random invite token with expiry and revocation, hashed at rest; join with display name; audit join/kick events; kicking closes the socket.

### 20B — Interactive collaboration
- [ ] **Participant submissions**: route guest input to the host turn runner as queued submissions with `(room_id, request_id)` idempotency; subscribe/reconnect with `since_seq`; gap detection resyncs from snapshot.
- [ ] **Roles and capability ticks**: Viewer (read/live), Participant (+ submit), Editor (+ abort/annotate/intervene), Admin (+ invites/roles/room settings). Enforce at the server; owner-only keys, filesystem, memory, vault, and other sessions are never delegable.
- [ ] **Tool grants**: shared rooms default to session-safe/read-only tool catalogs; write tools require explicit host permission and still pass through `PathScope`.
- [ ] **Multi-party tutor prompt**: include a bounded, server-verified participant roster and role conduct rules in `buildSystemPrompt`; attribute streaming and persisted messages.
- [ ] **Shared-room memory policy**: disable host memory retrieval and auto-store in shared rooms by default; optional room-scoped memory later. Never inject host private memories into a shared turn.
- [ ] **Per-session overrides**: project defaults → session/room overrides with explicit inherit/override/disabled semantics for tutor style, model, and tool grants; owner-only settings cannot be overridden.
- [ ] **Role-scoped process data and privacy boundaries**: expose task-level data (problem-solving steps, mistake patterns, hint use) with explicit consent; do not expose attention/behavior signals or unrelated learner profile data. The 2026 AIED survey found students accept steps/mistakes (~73–75%) but far less attention monitoring (~35%) — "help me, but don't track me."
- [ ] **Structured peer/teacher pairing**: support driver/navigator or student+teacher roles with teacher-led consolidation; Sierra Leone's teacher-led paired Gemini program gained +0.26 SD on unaided math tests. Treat shared chat as a mediation scaffold, not automatically collaborative learning.

### 20C — Teacher workflows
- [ ] **Interventions**: Editor annotation, hint-ladder request/injection, turn steering and abort; role-tailored UI controls.
- [ ] **Human-approval gate**: guest-triggered write/costly tool calls wait for host/Editor approval (Pi Durable signals pattern) with explicit deny and timeout handling.
- [ ] **Human-on-the-loop, not delegation**: teacher tools should support iterative pedagogical judgment (reviewing/adapting hints and interventions), not one-shot artifact generation. In a Türkiye RCT, a generic teacher AI tool reduced student motivation/confidence and lowered achievement for students of lower-performing teachers; usage was mostly minimal-iteration material generation (Sungu et al. 2026). Eedi tutors found message-by-message approval draining (2026), so design escalation/oversight rather than rubber-stamping.
- [ ] **Motivation, confidence, and affect checks**: measure student motivation, confidence, and stress alongside accuracy when evaluating teacher/peer workflows. AI kept students persisting on hard math but at 19.2% stress vs 5.8% with a human tutor (Cambridge/BJET 2026); teacher AI exposure reduced motivation/confidence in Sungu et al. (2026).

### 20D — Remote reach and async sharing
- [ ] **Transport adapter**: keep loopback-only by default; document/implement a TLS tunnel path for remote guests; evaluate Radius only as an optional adapter with no room logic inside it.
- [ ] **Session snapshot share/remix**: async read-only export/import of a session snapshot (no live server) as a simpler sharing path; strips host paths/secrets.
- [ ] **Classroom layer**: only after an explicit education-compliance gate (see [`Commercialization_Strategy.md`](Commercialization_Strategy.md)).
- [ ] **Equity and subgroup evaluation**: pre-specify results by baseline attainment, gender, and access conditions. Sierra Leone and Nigeria programs favored higher-baseline students (IZA 2026); Eedi's Star Maths pattern favored girls while boys did not benefit. Guard against widening gaps and evaluate who is not reached.

---

## 5. Backlog — learning intelligence

Long-standing items carried from Phase 11 Priority 5. They interlock with 17C/18B/18C; build the data layer once.

- [ ] **4-Axis Mastery Scoring**: extend the memory DB from a single score to `memory / comprehension / structure / application` — the data-layer foundation for the evaluator and knowledge graph ([`Implementation_MasteryScoring4Axis.md`](../archive/Implementation_MasteryScoring4Axis.md)). Coordinate with 17C/18C.
- [ ] **Mastery Evaluator Agent**: post-session LLM pass that scores concepts and writes back to memory; upgrades `wrapup.rs` into an intelligent study log ([`Implementation_MasteryEvaluator.md`](../archive/Implementation_MasteryEvaluator.md)). This is 17C's "post-session evaluation".
- [ ] **Feynman Mode**: the AI plays a curious non-expert while the student teaches; multi-turn, session-persisted, feeds comprehension scores ([`Implementation_FeynmanMode.md`](../archive/Implementation_FeynmanMode.md)).
- [ ] **Spaced Repetition Flashcards**: AI-generated decks, SM-2 scheduling, 4-button self-rating, due-today queue, `/flashcards` ([`Implementation_SpacedRepetitionFlashcards.md`](../archive/Implementation_SpacedRepetitionFlashcards.md)). Adopt 18B's mistake-bank and cold-start rules.
- [ ] **Knowledge Graph View**: force-directed concept map per project, nodes sized/coloured by mastery, typed edges from the evaluator, clickable 4-axis breakdown ([`Implementation_KnowledgeGraph.md`](../archive/Implementation_KnowledgeGraph.md)).

## 6. Backlog — quality, memory, UX

- [ ] **Math answer quality**: step verifier + mistake detector ([`Implementation_MathQualityTools.md`](../archive/Implementation_MathQualityTools.md)). Overlaps 17E — build one verifier.
- [ ] **Learner Levels**: adapt tutoring depth elementary → postgrad ([`Implementation_LearnerLevels.md`](../archive/Implementation_LearnerLevels.md)). Overlaps 17C's adaptive scaffolding; see also [`Implementation_LearnerModelAdoption.md`](../Implementation_LearnerModelAdoption.md).
- [ ] **Quiz Command**: wire `/quiz` onto existing primitives ([`Implementation_QuizSlashCommand.md`](../archive/Implementation_QuizSlashCommand.md)). Its results become 18B's evidence.
- [ ] **Memory Hardening**: retrieval tiers (working/episodic/semantic), trust scoring, lineage ([`Implementation_AgentMemory_PhaseC_TieringTrust.md`](../archive/Implementation_AgentMemory_PhaseC_TieringTrust.md)).
- [ ] **Memory Sanitization**: write-side injection/exfiltration policy ([`Implementation_AgentMemory_PhaseD_SafetySanitization.md`](../archive/Implementation_AgentMemory_PhaseD_SafetySanitization.md)). Retrieval-side isolation shipped as security item 7; confirm what remains before starting.
- [ ] **Provider settings are not sent**: `max_tokens` / `temperature` are editable in Settings but never reach the provider — recorded in [`OpenWebUI_Adoption_Review.md`](OpenWebUI_Adoption_Review.md). Small, user-visible; candidate to pull forward.
- [ ] **Open WebUI adoption candidates**: cache-stable prompt assembly, non-destructive input queue during streaming, provider-aware reasoning replay, model-managed memory tools, session content search, task-model titles, MCP generalisation, tool-output trust framing, Mermaid rendering (stretch). Evidence: [`OpenWebUI_Adoption_Review.md`](OpenWebUI_Adoption_Review.md).
- [x] **Textbook catalog expansion**: Abakcus list mined 2026-11-19 — 81 entries added (61 → 142), 20 dropped with reasons, 23 already present. Source queue and outcome in [`Textbook_Catalog_Backlog.md`](Textbook_Catalog_Backlog.md). Re-checked 2026-12-29 (124 titles: 104 cataloged, 20 intentionally omitted, 0 new); Open textbooks and catalog modal now link Abakcus plus seven other free-textbook lists.

## 7. Structural & performance

- [ ] **Finish the Rust service-layer migration**: remove or consolidate the legacy flat modules that coexist with `services/` (session logic duplicated; several services are thin wrappers; three legacy modules are dead). Plan: [`Implementation_ServiceLayerCompletion.md`](../Implementation_ServiceLayerCompletion.md). Steps 1–3 and 5 are also 19H.
- [ ] **Book tab PDF streaming**: replace the whole-file base64 round-trip (`read_project_textbook` → `atob` → Blob) with a `book://` scheme supporting HTTP Range, so pdf.js fetches only the xref + requested page. Removes the multi-second first-visit delay on 1000+ page books and is stricter than the current path scope (project-id URL, `PathScope::guard` per request). macOS first ([`Implementation_BookTab_PdfStreaming.md`](../archive/Implementation_BookTab_PdfStreaming.md)).
- [ ] **Code-generated `invoke_handler!` surface**: Specta supports this; ts-rs does not. Worth considering if the command surface grows (related: 19I).
- [ ] **Store/library revisit**: Zustand replacement is not planned; revisit only if evidence shows problems beyond state shape.
- [x] **UI extension registry (2026-12-24)**: Pi Roam-style component tokens, slots, plugin scopes, and contracts on the existing React/Tauri stack (`src/lib/uiRegistry.ts`, `src/ui/contracts.ts`, `src/ui/bootstrap.ts`, `TokenOutlet`/`SlotOutlet`). Plugins (`mathmate.core` plus drop-in `src/ui/contributions/*.tsx` default exports) can override tokens or add entries with scoped disposal; settings tabs, chat toolbar actions, context panel sections, chat message bubbles and composer (controls/footer/above slots), sidebar header/nav, and the answer footer render through extensions. Settings → Plugins lists plugins with status and toggles (dispose/reactivate, persisted), with error surfacing and retry. All persisted UI state (theme, plugin toggles, migration banner, book positions, font size) lives in `~/.mathmate/config.json`, not localStorage. Basis for the v3 UI discussion; no runtime/dependency change. See [[2026-12-24]].

## 8. Stretch & deferred

- [ ] **Lean formal verification** *(stretch)*: informal proof → Lean 4 via DeepSeek-Prover or similar → type-check locally, so no false positives. Prerequisites: affordable translation model, local Lean 4 subprocess, user education ([`Implementation_CompetitiveMath_Phase4_ProofCritique.md`](../archive/Implementation_CompetitiveMath_Phase4_ProofCritique.md)).
- 💤 **OS keychain for API keys**: move provider keys out of plaintext `~/.mathmate/models.json` into macOS Keychain / libsecret / Windows DPAPI ([`Implementation_Security_KeychainKeyStorage.md`](../archive/Implementation_Security_KeychainKeyStorage.md)). Deferred; today's mitigation is documented in [`SECURITY.md`](../SECURITY.md).
- 💤 **MathMate as an MCP server**: expose the app to external tools. Deferred until the ecosystem settles.
- 💤 **Classroom / collaboration**: multi-user teaching sessions — scoped as the proposed [Phase 20](#4-proposed--phase-20-shared-multiplayer-sessions-not-approved) review ([`PiRoam_Adoption_Review.md`](PiRoam_Adoption_Review.md)); not approved.
- 💤 **Commercialisation**: [`Commercialization_Strategy.md`](Commercialization_Strategy.md). Strategy only, no engineering queue.

## 9. Shipped

Compressed history. Each phase links to its implementation doc; do not re-expand here. A caveat means a shipped feature has a defect tracked in §1.

| Phase | Shipped scope | Evidence | Caveat |
|---|---|---|---|
| 1–9 | Prototype → model integration → vault → widgets → intent compiler, tracer, 3D surfaces | historical; no docs retained | — |
| 10 | Tauri migration (React + Rust + Vite), native menu, DOM streaming | historical | — |
| 11 P0 | Security & trust: no `eval` on model output, path scopes, CSP, sanitizer URL allowlist, memory→prompt isolation, study-log containment | [`NoEvalOnModelOutput`](../archive/Implementation_Security_NoEvalOnModelOutput.md), [`PathScopeGuard`](../archive/Implementation_Security_PathScopeGuard.md), [`ContentSecurityPolicy`](../archive/Implementation_Security_ContentSecurityPolicy.md), [`SanitizerHardening`](../archive/Implementation_Security_SanitizerHardening.md), [`MemoryPromptIsolation`](../archive/Implementation_Security_MemoryPromptIsolation.md), [`StudyLogPathContainment`](../archive/Implementation_Security_StudyLogPathContainment.md) | keychain deferred (§8); `book://` streaming open (§7) |
| 11 P1 | Session Manager: browse, search, bulk-manage sessions across projects | [`SessionManager`](../archive/Implementation_SessionManager.md) | — |
| 11 P4 | PDF import (TOC + vault study notes), in-app Book tab with region capture and PDF text selection (Quote to chat), free textbook catalog, full-text search + `search_textbook` | [`PDFViewerTab`](../archive/Implementation_PDFViewerTab.md), [`FreeTextbooks`](../archive/Implementation_FreeTextbooks.md), [`TextbookContentIntegration`](../archive/Implementation_TextbookContentIntegration.md), [`VaultSearchRetrieval`](../archive/Implementation_VaultSearchRetrieval.md) | → 19A, 19B |
| 12 | Segment timeline: canonical schema, legacy adapters, OpenAI tool protocol, fragmented delta assembly, bounded rounds/timeouts, visible thinking, process block, tool formatting | [`Timeline_TimelineDataModel`](../archive/Implementation_Timeline_TimelineDataModel.md), [`ToolRegistryExecution`](../archive/Implementation_Timeline_ToolRegistryExecution.md), [`RenderingUI`](../archive/Implementation_Timeline_RenderingUI.md), [`ChatView_ProcessBlock`](../archive/Implementation_ChatView_ProcessBlock.md), [`ChatView_ToolFormat`](../archive/Implementation_ChatView_ToolFormat.md) | → 19D |
| 13 | Synapse MCP: stdio JSON-RPC client, vault UI on `note_*`, related notes, citation chips, quick save | [`SynapseIntegration`](../archive/Implementation_SynapseIntegration.md), [`Phase1`](../archive/Implementation_Synapse_Phase1_McpSubprocess.md), [`Phase2`](../archive/Implementation_Synapse_Phase2_VaultUI.md), [`Phase3`](../archive/Implementation_Synapse_Phase3_ContextIntegration.md) | — |
| 14 | Typed API client, service layer, unified `AppError`, turn orchestrator, vault backend, CSS modules, TS↔Rust codegen | [`ArchitecturalHardening`](../archive/Implementation_Phase14_ArchitecturalHardening.md), [`14B`](../archive/Implementation_Phase14B_StreamTurnOrchestrator.md), [`14E`](../archive/Implementation_Phase14E_UnifiedErrorModel.md), [`14H`](../archive/Implementation_Phase14H_TsRustTypeAlignment.md) | legacy modules remain → §7 |
| 15 | Component decomposition, discriminated-union stream state, Anthropic wire protocol, orchestrator E2E suite, multi-vault | [`15A`](../archive/Implementation_Phase15A_ComponentDecomposition.md), [`15B`](../archive/Implementation_Phase15B_DiscriminatedUnionStreamState.md), [`15C`](../archive/Implementation_Phase15C_AnthropicWireProtocol.md), [`15D`](../archive/Implementation_Phase15D_TurnOrchestratorE2ETests.md), [`15E`](../archive/Implementation_Phase15E_MultiVaultSupport.md) | 15C → 19E; 15E → 19C; 15F → 19I |
| 16 | Competitive math: olympiad coach + hint ladder + `/problem`, problem bank + practice flow, 10 Evan Chen catalog entries, `/critique` proof panel | [`Phase1`](../archive/Implementation_CompetitiveMath_Phase1_HintLadder.md), [`Phase2`](../archive/Implementation_CompetitiveMath_Phase2_ProblemBank.md), [`Phase3`](../archive/Implementation_CompetitiveMath_Phase3_Catalog.md), [`Phase4`](../archive/Implementation_CompetitiveMath_Phase4_ProofCritique.md) | 16A → 19D |
| 17A | Pedagogical guardrails in the default system prompt | — (see §2) | — |

---

## Appendix — where things live

| Topic | File |
|---|---|
| Contributor rules, build/test commands | [`AGENTS.md`](../../../AGENTS.md) |
| Human contributor guide | [`CONTRIBUTING.md`](../../../CONTRIBUTING.md) |
| Component diagram, turn walkthrough, rough edges | [`docs/ARCHITECTURE.md`](../../ARCHITECTURE.md) |
| Threat model, CSP | [`SECURITY.md`](../SECURITY.md) |
| Changelog | [`CHANGELOG.md`](../CHANGELOG.md) |
| Dev logs | [`03_Dev_Logs/`](../03_Dev_Logs/) |
| Design specs | [`01_Design_Specs/`](../01_Design_Specs/) |
| Reading desk v3 — design review and Paper MCP brief (design only) | [Reading desk handoff](../01_Design_Specs/Reading_Desk_Paper_Handoff.md) |
| Reading desk v3 — implementation (top nav, Desk, Notes/vaults, Library/Open textbooks, Reader rails, Threads, Practice, Settings, Memories) | [Dev log 2026-12-24](../03_Dev_Logs/2026-12-24.md) |
| Packaging & desktop install — justfile, user install launcher/icons, Tauri bundles | [Dev log 2026-12-24](../03_Dev_Logs/2026-12-24.md) |
| Architecture decision records | [`adr/`](../adr/README.md) |
| Adoption reviews | [`DeepTutor`](DeepTutor_Adoption_Review.md), [`OpenWebUI`](OpenWebUI_Adoption_Review.md), [`Pi Roam`](PiRoam_Adoption_Review.md) |
| Archived implementation plans | [`archive/`](../archive/README.md) |
