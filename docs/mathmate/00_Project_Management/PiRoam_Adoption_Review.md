# Pi Roam Adoption Review

**Status:** Proposed — no code changes made.
**Date:** 2026-12-21
**Scope:** Review [Pi Roam](https://pi.dev/roam) (public alpha, released 2026-12-21) and the Earendil Pi family for ideas and components MathMate can use. Focus: a multiplayer session where another student or teacher works in the same session. Not a feature-parity exercise: Pi Roam is a self-hosted, plugin-based agent platform with browser clients; MathMate is a local-first Tauri desktop tutor whose model turns run in the webview and whose data lives under `~/.mathmate/`.

**Sources (read 2026-12-21):** [pi.dev/roam](https://pi.dev/roam), [Pi Goes Roaming](https://earendil.com/posts/pi-roam/), [Pi Roam docs](https://docs.earendil.com/pi/latest/roam), [Pi Durable](https://pi.dev/durable), [Pi Durable docs](https://docs.earendil.com/pi/latest/durable), [Pi SDK docs](https://docs.earendil.com/pi/latest/sdk), and the MIT-licensed [earendil-works/pi](https://github.com/earendil-works/pi) repository (`packages/chord/README.md`, `packages/durable/README.md`, `LICENSE`). Also the earlier pi-durable evaluation in [`../Implementation_ServiceLayerCompletion.md`](../Implementation_ServiceLayerCompletion.md).

---

## Verdict summary

| Priority | Area | Outcome |
|---|---|---|
| P1 | Shared session host | Host's MathMate runs a local room server; host owns the session file, provider keys, and tools; guests join by invite from a browser. |
| P1 | Roles & capabilities | Adopt Pi Roam's role + capability-ticks model (Viewer, Participant, Editor, Admin) enforced server-side, scoped to one session. |
| P1 | Ordered log, replay, idempotency | Append-only room events with `seq`, snapshot + tail replay, and `request_id` de-duplication; builds on roadmap 18A. |
| P1 | Multi-party tutor awareness | Attribute messages by author/role; give the tutor a participant roster and role-aware conduct rules; disable host private memory in shared rooms by default. |
| P2 | Per-session overrides | Borrow places/things inheritance for session-level overrides of project config (tutor style, model, tools). |
| P2 | Teacher interventions & approval | Editor actions (steer, annotate, abort) and a human-approval gate for guest-triggered tool calls (Pi Durable's signals pattern). |
| P2 | Remote reach | Optional TLS tunnel/relay; evaluate Radius only as a transport adapter, not a dependency. |
| Not adopted | Platform & runtimes | Pi Roam plugins/platform, Chord or Pi Durable as the runtime, Pi coding-agent SDK, pi-ai provider layer, thin desktop wrapper. |

---

## P1 — Multiplayer shared session (host-owned room)

**Pi Roam.** The owner runs a Pi server on a machine they control. Others join through an invite and sign in; people can be put in groups. A session is a place with its own agents. Everyone watching a session sees the same thing live, including apps built while they watch, while each person keeps control over their own UI. Links address everything, so a shared URL opens the session for anyone with permission. Guests need only a browser, not an account.

**Problem in MathMate.** Sessions are local JSONL files (`mathmate/src-tauri/src/services/session.rs:31-150`) with no concept of authors, participants, rooms, or live viewers. A turn is assembled, streamed, and appended entirely inside the host's webview (`mathmate/src/stores/chatStore.ts:215`, `lib/turn/orchestrator.ts:33`); the Rust side persists and exposes tools but does not proxy model traffic (`docs/ARCHITECTURE.md`, "Components"). The only HTTP surface is the loopback PDF range server (`mathmate/src-tauri/src/book_stream.rs:202`), which binds `127.0.0.1:0` with a per-process token. There is no path for a second person to observe or contribute.

**Change.**

- **Host stays the MathMate desktop app; guest is a browser client.** Reuse the loopback-server pattern from `book_stream.rs` (axum + per-room random token + thread-owned tokio runtime) for a new room server. Server-side room logic lives in Rust; it is the only writer to disk and the only component guests talk to.
- **Room scope = one session ID.** Snapshot is the existing `Session` (header + messages) loaded through `SessionService`. Live updates are WebSocket frames: submissions, turn events, presence, role changes.
- **Keep model execution where it is.** The host webview still runs `runTurn` and holds provider keys and CSP-scoped `fetch` (see `docs/ARCHITECTURE.md`, "Security model"). Add a thin bridge: guest submissions arrive over WS → room server emits a Tauri event to the host webview → `chatStore` queues/runs the turn; host turn events are posted through a Tauri command → room server fans them out to guests. No provider key, API call, or tool credential moves to the guest.
- **Separate guest bundle.** The guest page is a small web entry (transcript + composer + presence) served by the room server with its own strict CSP. It must not import `@tauri-apps/api`, call `invoke`, or receive any Tauri capability. The desktop app and guest browser share rendering primitives (`renderMarkdown`, `sanitize`) but not the Tauri shell.
- **What is shared and what is not.** Shared: transcript, in-flight streaming view, presence, role-scoped controls. Not shared by default: host `models.json`/API keys, memory DB, learner profile, vault, project files, other sessions, and host settings. Turn tools in a room default to the session-safe read-only set; write tools require explicit host permission (see roles below).
- **Transcript attribution.** Add an optional author record to persisted messages (participant id, display name, role) or a sidecar room log that references message IDs. Existing sessions without authors remain valid; the owner is the implicit author of legacy messages. Exact schema belongs in the implementation doc and an ADR (it changes the session data model boundary).
- **Concurrency.** At most one active turn per session. Submissions while busy enter a visible queue ordered by `seq`; only capabilities with `abort_turn` may cancel. This matches the existing single-turn state machine (`lib/turn/phase.ts`) instead of introducing parallel tutor runs.

**Verify.** Owner opens a room and shares an invite URL; a guest on the same machine opens it in a browser. Guest sends a message; both sides see streaming tokens and the persisted transcript. A second guest joining mid-turn receives the snapshot plus live tail. A reconnect with `since=seq` catches up without duplicate or missing messages. A guest cannot read host files, memory, or settings; the host closing the app ends the room cleanly.

---

## P1 — Roles, capabilities, and invites

**Pi Roam.** People, groups, and a session's agents get a role at a place or thing: Viewer, Participant, Editor, Admin, or None. A role at a place holds below it except where a place is Private. What a role may do with a kind of thing is that kind's "ticks" (Read, Write, Use, …). A session's agents are Editor of their own session and at most Participant on inherited things. Roles and UI can be tailored per person.

**Problem in MathMate.** There is one implicit user (the local owner) with all capabilities. Nothing distinguishes a learner asking a question from a teacher steering the session, an observer watching, or a guest allowed only to read.

**Change.** Adopt the role/ticks idea with a deliberately small capability table, enforced at the room server on every WS/HTTP command (UI hiding is not enforcement):

| MathMate role | Pi Roam analogue | Capabilities (ticks) |
|---|---|---|
| **Viewer** | Viewer | `read_session`, receive live stream and presence |
| **Participant** | Participant | Viewer + `submit_message` (queued as a turn input) |
| **Editor** (teacher/peer helper) | Editor | Participant + `abort_turn`, `annotate`, `intervene` (teacher note / hint injection / steer), `request_hint` |
| **Admin** (owner) | Admin | Editor + `manage_invites`, `manage_roles`, `manage_room` (rename/archive/delete), grant room tool ticks |
| **None** | None | No access (kick/revoke) |

- **Owner-only, never delegable:** `models.json`, provider keys, OS keychain, arbitrary filesystem access, memory database, other sessions and projects. An Admin is still bounded by the room's session; only the host process touches the host's filesystem. Pi Roam grants agents Editor of their own session and at most Participant on what comes from above — apply the same ceiling to the tutor agent: it may read and write the shared session, and only use project context the owner attached to that room.
- **Tool ticks.** The room carries a tool grant (default: read-only/session-safe tools such as `calculate`, `get_current_date`, `graph`, `search_textbook`, read-only vault tools). `vault_write` and any future host-mutating tool are off unless the owner explicitly enables them for the room; `PathScope` still enforces containment at execution.
- **Invites.** Role-bound random tokens with expiry, optional max uses, and revocation. Store hashes server-side; join with a display name without creating an account (as Pi Roam allows for invitees). Issue a per-participant session token after join; support kick and "rotate invite" (invalidates old join tokens, keeps or revokes active members as chosen). Log join/role/kick events to the existing `audit.rs` audit log.
- **UI.** Role determines available controls (e.g. teacher intervention controls, invite management); server returns explicit capability errors for anything a role lacks.

**Verify.** A table-driven test exercises every role × command pair and asserts allow/deny. A Viewer's forged submit frame returns 403 and changes nothing. A revoked invite cannot be redeemed; kicking an active participant closes their WS immediately. A teacher/Editor cannot read host settings, memory, or other sessions through any room endpoint.

---

## P1 — Ordered shared log, replay, and idempotency

**Pi Roam / Pi Durable.** Pi Durable commits every state change before it is shown; tasks checkpoint each step so a restarted process resumes; a `requestId` makes a submission count exactly once; a read-only session can be opened by processes that only display it; watchers receive ordered updates. Pi Roam is built on Durable and Chord.

**Problem in MathMate.** Roadmap 18A already identifies the gap: the completed assistant message is appended only after streaming ends (`chatStore.ts:445`, cancel/error paths at `:488`, `:520`, `:569`), so a crash or force-quit mid-turn loses partial output. Multiplayer makes ordered replay mandatory rather than merely nice: a late joiner, a reconnecting guest, or a host UI refresh all need the same authoritative sequence.

**Change.**

- **Land 18A first.** Extend the turn record with `turn_id`, `status` (`running | completed | aborted | errored`), and `seq`; flush partial segments on a debounce and at tool-round boundaries; on load surface an unfinished turn as interrupted and offer retry.
- **Room event log.** A separate append-only room log (SQLite or JSONL under the room directory) with monotonic `seq`, timestamp, actor, and event kind: `member_joined`, `member_left`, `role_changed`, `submission` (carrying `request_id`), `turn_started`, `turn_checkpoint`, `turn_completed`, `turn_aborted`, `turn_error`, `annotation`. Completed transcript messages remain authoritative in the session JSONL; room events reference message IDs and carry ephemeral streaming state.
- **Replay protocol.** Clients connect with `since_seq` (or none for snapshot + tail); the server streams ordered events after that sequence, then live events. Detect gaps and resync from a fresh snapshot. Include the current turn state so a late joiner sees an in-progress stream immediately.
- **Idempotent submissions.** Key submissions by `(room_id, request_id)`; retries after reconnect return the original accepted event rather than enqueuing a second turn. Host crash/restart uses 18A's interrupted-turn record instead of replaying a model call automatically.
- **Host / guest consistency.** The host webview applies the same event stream it publishes, so the owner and guests cannot diverge. Do not broadcast raw token deltas without sequence numbers; coalesce checkpoints while streaming (e.g. short interval) and always emit a terminal event.

**Verify.** Duplicate submission with the same `request_id` produces one turn. Reconnect at sequence N yields exactly N+1 onward. Killing the host mid-turn and reopening shows the same interrupted partial turn to host and a returning guest. A late joiner during streaming sees partial text within one checkpoint interval.

---

## P1 — Multi-party tutor awareness and memory privacy

**Pi Roam.** People and things can be named with `@` in a session, roles are known to the system, and sessions can contain agents and subagents with scoped permissions. Everyone sees the same shared state.

**Problem in MathMate.** The system prompt is single-learner: `buildSystemPrompt` (`mathmate/src/lib/turn/prompt.ts:94`) takes the user system prompt, tutor style, retrieved memories, and textbook flag, with no participant concept. `Message` has no author field (`services/session.rs:120`). In a shared session two failures follow immediately:

1. **Pedagogy/role confusion.** The tutor's guardrails tell it to prompt a student's attempt and avoid full solutions. A teacher asking "show the full solution for this class" or a peer helping would be treated as the student unless the prompt knows who spoke.
2. **Memory leak.** Every turn retrieves up to 8 host memories using the input text (`chatStore.ts`, memory retrieval block) and injects them into the prompt. In a shared room, the host's private memories or learner profile could surface to guests through the tutor's answer. This is unacceptable by default.

**Change.**

- Persist and display author + role per message (display-name chips, actor shown on streaming turns).
- Add a bounded roster block to the prompt for shared sessions: participant names and roles, plus conduct rules — default to scaffolding the student; honor explicit teacher/Editor interventions; never treat the teacher as the student; do not attribute statements to the wrong participant. Keep the block size-capped like retrieved memories.
- **Shared-session memory policy:** disable global host memory retrieval and memory auto-store in shared rooms by default. A room may opt into a room-scoped memory namespace later; host private memory is never injected into a shared turn without explicit owner opt-in. Likewise, do not write shared transcript content into the host's personal memory DB automatically.
- `@mentions` are optional after attribution works; do not build mention parsing in the first slice.
- Do not invent participant identity from message content; identity comes from the authenticated room token.

**Verify.** A teacher message requesting a worked solution is handled as a teacher request, while a subsequent student message still gets the scaffolding path. With host memories present and a shared room active, no memory text appears in the prompt or answer. Shared turns write no new host memory rows. Author and role render correctly after reload.

---

## P2 — Per-session configuration overrides (places/things inheritance)

**Pi Roam.** Workspaces are places; configuration (instructions, tools, session defaults, skills) shapes a place and everything below it, and a place may override or disable what it inherits. Settings are things living in a place.

**Problem in MathMate.** Project settings (`tutor_style`, `default_model`, `textbook_path`) apply to sessions, and `SessionHeader` already stores model/provider/tutor style, but per-session overrides are implicit and tool configuration is not represented at session scope.

**Change.** When adding room settings, follow the inheritance shape: project defaults → session overrides → room overrides (only where a room Admin may change them). Keep explicit "inherit / override / disabled" semantics rather than copying every field. Useful independently of multiplayer: a teacher can pin a shared session's tutor style or model without changing the student's project.

**Verify.** A session override survives reload and does not mutate project defaults; clearing it falls back to the project value; a room cannot override an owner-only setting.

---

## P2 — Teacher interventions and human-approval gate

**Pi Roam / Pi Durable.** Hooks can block a tool call until a person approves it, using durable signals that sleep without holding a process. Roles constrain what participants and agents may do with things.

**Change.** Editor role gets explicit interventions: pause/abort the active turn, inject a teacher note (attributed in the transcript), request/offer a hint ladder, and steer the next turn. For guest-triggered tool calls that write or cost, add an approval gate: the tool task waits on a host/teacher approval signal, with timeout and deny behavior defined. This is the same "signals" shape Pi Durable documents, but implemented on the existing turn orchestrator and Rust tool boundary rather than adopting the harness.

**Verify.** A guest-triggered `vault_write` (if enabled at all) pauses for host approval; deny returns a clear tool error and writes nothing; approval proceeds once; no approval request survives a host restart silently as approved.

---

## P2 — Remote reach and browser access

**Pi Roam.** Browser-first so a guest needs only a link; desktop apps are thin wrappers around the same pages. Remote reach can use the user's own tunneling or the optional paid Radius service. Alpha gaps called out by Earendil: no sandboxing yet (agents run with full machine access; roles govern things in Roam, not the shell), Windows experimental, no Linux desktop app.

**Change.**

- **Local first:** bind `127.0.0.1` only for 20A/20B. Cross-device access requires explicit opt-in plus TLS and authentication; never expose plaintext room HTTP on `0.0.0.0` by default.
- **Transport adapter:** remote reach is a deployment concern, not room logic. Support a documented TLS reverse-tunnel setup (e.g. user-managed Tailscale/Cloudflare tunnel) first. Evaluate Earendil Radius as an optional adapter only if its API and licensing fit; do not make it a core dependency or store room logic there.
- **Guest browser enables phone/tablet participation** without porting MathMate's desktop features. Keep the guest surface intentionally narrow (session view + role-permitted actions).
- **Async share/remix** (read-only exported session snapshot imported into another workspace, per the archived C1 plan) is simpler than live rooms and can ship as a fallback or precursor; it does not replace live collaboration.

**Verify.** A guest on another device reaches a room through a TLS tunnel, and plaintext LAN binding is refused unless the user explicitly enables it with a warning. Snapshot export/import round-trips a session without host paths or secrets.

---

## pi / Earendil offerings evaluated

| Offering | License / status | What it provides | Decision for MathMate |
|---|---|---|---|
| **Pi Roam** | Public alpha, Earendil product; monorepo MIT | Self-hosted agent OS: places/things, roles + ticks, invites, browser clients, sessions with agents, plugins, built on Durable + Chord; optional Radius. | **Borrow the model** (roles/ticks, invites, session-scoped agents, links, live shared view). Do not embed Pi Roam or its plugin platform: different runtime (Node), plugin surface conflicts with MathMate's CSP/PathScope/trust model, alpha with no sandboxing. |
| **@earendil-works/chord** | MIT | Object runtime across processes: contracts/schemas, documents/store, live references, principals, links (IPC/WebSocket), HTTP, workers, web + React surfaces, experimental delta sync. | **Not adopted now.** It would add a Node sidecar/runtime or replace the Rust service layer; most value is for a general multi-room/plugin platform. Revisit only if remote/hosted multi-room requirements outgrow an axum WS room (spike gate in Phase 20D). |
| **@earendil-works/pi-durable** | MIT, explicitly experimental | Durable conversations/tasks/documents, checkpoint/resume, `requestId` de-duplication, signals, watch streams, SQLite/JSONL storage, multiplayer watching. | **Already rejected as MathMate's turn runtime** (2026-10-08, [`../Implementation_ServiceLayerCompletion.md`](../Implementation_ServiceLayerCompletion.md)). Multiplayer does not reverse that: borrow the ordering/idempotency/signal semantics and extend MathMate's own turn journal (18A). Re-evaluate only for a headless hosted multi-room server, with a spike first. |
| **@earendil-works/pi-ai** | MIT | Unified multi-provider LLM API. | **Not needed for multiplayer.** MathMate calls providers directly from the webview under a strict CSP (`providers.ts`), and 19E is already the Anthropic wire fix. Switching provider stacks is unrelated scope. |
| **Pi CLI / coding-agent SDK** | MIT | Terminal coding agent and embeddable TS SDK. | **Not adopted.** Different product role (coding agent tools vs math tutor loop, path-scoped tools, visible reasoning, hint ladder). |
| **Radius** | Paid Earendil service | Roaming/tunneling/relay for reaching a host remotely and sharing to others. | **Optional transport only.** Keep room protocol independent; test behind an adapter if ever needed. |
| **Pi packages/plugins** | Community npm mirror | Extensions/skills/prompts for Pi. | **Not adopted.** MathMate's extension path is Synapse/MCP; arbitrary plugin code would bypass current trust boundaries. |

---

## Proposed architecture

```mermaid
flowchart LR
  subgraph Host["Host machine (owner)"]
    UI["MathMate webview<br/>chatStore + runTurn<br/>provider keys, CSP fetch"]
    RS["Rust room server<br/>axum HTTP + WS<br/>tokens, roles, sequencer"]
    ST["~/.mathmate<br/>session JSONL + room log"]
    UI <-->|"Tauri commands/events"| RS
    RS <--> ST
  end
  Guest["Guest browser (student/teacher)<br/>HTTP/WS only · no Tauri IPC"]
  Guest <-->|"invite + session token<br/>snapshot + since_seq replay"| RS
```

Key invariants:

- Host process is the only writer; guests hold no filesystem path and no provider credential.
- Model/tool execution stays on the host; the room server validates and orders, then bridges events.
- Every mutation is role-checked at the server; every shared change has a sequence number and an actor.
- Shared rooms default to no host memory retrieval/store and read-only tool grants.

## Threat-model additions

- **Untrusted guest client and token.** Validate every frame; constant-time token compare (as `book_stream.rs` does); store invite hashes, expire and revoke; prefer invite token in URL fragment over query so it stays out of request logs; issue a per-participant token after join.
- **Origin/CSP/rate limits.** Guest web surface gets its own strict CSP (no inline remote scripts, no Tauri origins), origin checks on WS upgrade, and limits on message size, frame rate, participants, and queue length.
- **Prompt injection from a participant.** Guest text is untrusted input; it already enters the normal message pipeline, but the participant roster block and any teacher annotation must be delimited and labeled by server-verified role, never by user-supplied text claiming a role.
- **Privacy.** Session-scoped visibility only; no host memory injection; optional room-scoped memory; audit join/role/kick/tool-approval events; explicit host consent when enabling write tools. Classroom/compliance claims (FERPA/COPPA/GDPR) remain future work for an education plan, not implied by local-hosted beta.
- **Tool safety.** Keep `PathScope` enforcement at execution; room tool grants restrict the catalog; guest-triggered writes wait for host approval.

---

## Proposed roadmap phase (Phase 20)

Gate: land the relevant Phase 19 defects first — especially 19D (segment persistence), 19F (atomic writes), 19H (session lifecycle) — plus 18A (durable turn journal). Write an implementation doc and an ADR for the room/session schema and protocol before entering §1.

- **20A — Local read-only room.** Rust room server (loopback + invite token), separate guest web page with snapshot + live replay, host turn-event broadcasting, author/role fields in the session model, room event log skeleton. Verify late join/reconnect/revoke.
- **20B — Interactive collaboration.** Participant submissions routed to host turn runner with queue + `request_id` idempotency; Viewer/Participant/Editor/Admin capability table; invite management/kick/audit; presence; tutor roster prompt; shared-room memory policy; safe tool grant.
- **20C — Teacher workflows.** Annotations, steer/abort interventions, role-tailored view, host approval gate for guest-triggered tools.
- **20D — Remote reach and async sharing.** TLS tunnel guidance/optional Radius adapter, browser access from another device, session snapshot export/import/remix; classroom layer only after an explicit compliance gate.

Acceptance for the phase: a student and teacher share a live MathMate session from two clients with the correct role permissions, no host-private data leaks, and reconnects/crashes do not corrupt or duplicate the transcript.

---

## Not adopting

- **Pi Roam's plugin/self-extension model.** Agents editing app plugins and hot-reloading them is powerful for a general platform but conflicts with MathMate's fixed tutor surface, strict CSP, and path-scoped tool model.
- **Pi Roam as the app shell / browser-first replacement for Tauri.** Guest browser access is valuable; moving the owner experience off the desktop app would discard Tauri-native dialog/fs/shell integration and the existing Rust services.
- **Chord or Pi Durable as the runtime in this phase.** Borrow their primitives (ordered commits, replay, idempotency, signals, principal-scoped permissions) and implement the minimal version in Rust/TypeScript where MathMate already lives. Both are young (Durable API changes without notice; Chord sync experimental), and adopting either adds Node runtime/packaging and a second state store.
- **Pi AI / coding-agent SDK / packages.** No multiplayer benefit; would duplicate the provider, turn, and tool layers MathMate already owns.

---

## Suggested sequencing

1. Finish Phase 19 correctness gate items (19D, 19F, 19H) and 18A's durable turn journal — both are prerequisites for replayable shared sessions.
2. Write the room implementation doc + ADR: message author schema, room event log, WS protocol frames, capability table, invite/token lifecycle.
3. 20A: loopback room server + read-only browser guest + snapshot/live replay.
4. 20B: interactive Participant/Editor/Admin roles, submissions through host turn runner, tutor roster + shared-room memory policy.
5. 20C: teacher interventions and tool-approval gate.
6. 20D: remote tunnel/Radius evaluation and snapshot export/remix.

Optional parallel quick win: async read-only session snapshot share/import (no live server), which gives teachers/students a sharing path before rooms land.

---

## References

- Pi Roam: <https://pi.dev/roam>
- Launch post: <https://earendil.com/posts/pi-roam/>
- Pi Roam docs: <https://docs.earendil.com/pi/latest/roam>
- Pi Durable: <https://pi.dev/durable> and <https://docs.earendil.com/pi/latest/durable>
- Pi SDK docs: <https://docs.earendil.com/pi/latest/sdk>
- Repository: <https://github.com/earendil-works/pi> (`packages/chord/README.md`, `packages/durable/README.md`, `LICENSE`)
- Prior pi-durable evaluation: [`../Implementation_ServiceLayerCompletion.md`](../Implementation_ServiceLayerCompletion.md)
- MathMate architecture: [`../../ARCHITECTURE.md`](../../ARCHITECTURE.md)
