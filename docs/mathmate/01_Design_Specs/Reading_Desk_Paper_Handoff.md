# MathMate v3 — Reading desk: Paper design handoff

**Design review:** 2026-12-24 · **Target:** [MathMate v3 — Reading desk, Page 1](https://app.paper.design/file/01MAM6CCX5EQ50V6630GFHJS0Z/Pa1) · **Baseline:** 16 desktop artboards, A–P, all 1440 × 900.

> **Task for the next agent:** Use Paper MCP to refine the existing reading desk and design the missing study workflows, especially notes and project vaults. Deliver editable artboards in the linked file, not React, Rust, or a separate prototype. Preserve the original A–P boards. The [roadmap](../00_Project_Management/Roadmap.md) owns app implementation priorities; this is a design brief, not approval to change them.

## Direction to preserve

The student opens a book, not a chatbot. Keep the page central, the tutor optional, and the route back to the same passage obvious. Preserve the Desk’s recent-context recap, quiet book covers, selection-based questions, attempt-first help, and the expanded thread’s worked example beside a geometric check. Do not bring back a permanent project sidebar to accommodate more features.

Use the file’s current tokens: Spectral for titles and book text, IBM Plex Sans for controls and conversation, pale green-gray ground, white PDF, dark ink, restrained green for actions and selection. Keep the compact corners, flat surfaces and thin dividers. Muted text already measures 5.74:1 on the ground and 6.23:1 on the surface. Improve small type and control affordances before changing the palette. The older SwiftUI specs in this folder are **not** the v3 visual reference.

## Working in Paper

1. Load the Paper MCP guide, inspect the linked file, selection, pages, tokens and components. Check for work added since this review. Use artboard names, not their order on the canvas.
2. Create a **Reading desk — review pass** page or reuse it if present. Duplicate relevant boards as starting points. Keep A–P untouched; avoid global token or component edits that would change the baseline. Use the file’s fonts after checking availability.
3. Group variants by workflow. Give each a descriptive name, window size and state. Use the same book, exercise, project and note across the walkthroughs below. Show intermediate states, not just final screens. Use short adjacent annotations for behavior a still cannot show.
4. Capture and inspect Paper screenshots at native size after each group. Check fit, spacing, type, contrast, alignment and clipping. Fix issues in the variants, release working indicators, then return the page link, artboard names and unresolved decisions. Do not claim that static artboards prove runtime behavior.

## First design pass: notes and vaults

**Gap:** A–P show books and conversations, but no way to find a personal note, choose the project that owns it, or save study work. The current app already has project vaults, a Markdown browser/editor, related notes, citations and quick save. The placement and interactions below are **proposed v3 designs**, not claims that every path works today.

### Navigation and ownership

- Add **Notes** beside Desk and Library. Put a compact project switcher on the Desk and Notes page, with create, switch and manage actions. Show the project in the reader’s context menu so the same book can be studied in different projects without ambiguity.
- A **project** groups study sessions and linked folders. A **vault** is a local folder of Markdown notes, compatible with Obsidian. A project may have several; show one active vault by name. A **note** is a user-managed file, not a tutor memory, a PDF or a conversation. Keep reading and ordinary questions available without a vault.
- In the reader, offer **Notes** as an optional side panel sharing space with Contents and Tutor. Switch panels without losing page, selection, draft or thread. Offer **Open in Notes** for full editing and a clear way back to the passage. Avoid three narrow columns.

### Artboards to draw

| State | What the student should see and do |
|---|---|
| No vault linked | Explain the folder in one sentence. Offer **Link existing folder**, **Create vault** and **Continue without notes**. Show the project and chosen folder before linking. Do not imply a library import or cloud upload. |
| Project → Vaults | Show two named folders, paths, active state and availability. Include add, switch, rename display name and unlink. Confirm **Unlink from project** with “Files stay on disk.” Distinguish this from deleting a note. Show a missing folder with **Locate folder** and **Retry**. |
| Notes browser | Within `Linear Algebra` → `Course notes`, search “eigenvector”. Show folders, snippets, selected note, refresh, new note, no results and an empty vault. Disambiguate duplicate titles by relative path. Keep the vault switcher visible. |
| Note detail and editing | Preview `Chapter 5/Eigenvectors.md` with prose, rendered math, a wiki link and backlinks. Show Markdown source/edit mode, open externally, save, cancel, unsaved changes, failed save with draft retained and explicit delete confirmation. Guard switching notes, vaults or projects with unsaved edits. |
| Reading → Notes | From p. 128, select the characteristic polynomial and choose **Add to note**. Preview the excerpt, book, page and destination. Offer new note or append to an existing note, never silent replacement. Show **Saved → Open note** and a link back to the source. |
| Notes → Tutor → Notes | Show related notes separately from material attached to the next message. Preview a selected excerpt, attach or remove it, send, then open the cited note from the answer. Show **Save to vault** on the answer and on a completed attempt, with destination, editable title and preview. Save the chosen content, not the reasoning trace. |
| Switch or lose access | Switch from `Course notes` to `Personal` with a pending note excerpt. Resolve edits first, clear or explicitly reconfirm pending context, refresh results and display the new destination. Never silently redirect a write or substitute a same-named note. Show unavailable historical citations and an actionable error if an integration is offline. |

**Trust boundary:** Browsing a vault is distinct from sending material to a provider. Make included excerpts, tutor note reads and created/updated files identifiable. Do not present an optional integration outage as data loss. Show which operations remain available; do not promise unsupported fallback editing. A failed write must not look saved.

**Grounding for the designer:** [Vault browser](../../../mathmate/src/pages/VaultPage.tsx), [vault switcher](../../../mathmate/src/components/Settings/VaultSwitcher.tsx), [citation and save actions](../../../mathmate/src/components/chat/VaultChips.tsx), [related notes, memory and usage](../../../mathmate/src/components/context-panel/sections.tsx). [Roadmap §19C–D](../00_Project_Management/Roadmap.md) records active-vault and hint persistence gaps. Design the intended outcome; flag those dependencies for engineering rather than reproducing the defects.

## Refine the existing boards

| Baseline | Review finding and design change |
|---|---|
| A · Desk | Remove the repeated “Pick up” headings. Make recap entries jump to the page, exercise or thread. Keep **Continue reading** primary. Page progress is not mastery. Show an optional independent retry of a previously hinted exercise, without streaks or scores. |
| B · Library | Preserve inspection beside the collection. Add compact list view, long titles, missing covers, scanned PDFs and indexing failure. Distinguish removing a library entry from deleting its file. |
| C · Bookstore | Try **Open textbooks** to signal free access. Preserve the featured book. Make A–Z results and recent-activity ordering unambiguous across columns. Show download progress, failure and retry. |
| D–H · Reader | Distinguish Fit page from Fit width. Explain what “Tutor • 1” counts or remove the count. Keep screenshot preview, recapture and remove actions near the draft. A citation should reopen the correct page and highlight its source. |
| F, H, K · Context | Keep book/thread identity in the header, previously sent sources on their messages and pending attachments inside the composer. The p. 126 answer must not appear to answer the newly selected p. 128 equation. Show what changes when the student turns the page. |
| I–J · Guided problem | Keep Attempt → Hints → Done, including handwritten attempts and “I don’t know where to start.” Make **Check my work** primary; keep **I solved it** and **I’m stuck** secondary. Show an incorrect attempt, targeted feedback, revision, completion and later independent retry. Match the send arrow to the light icon on F, H and K. |
| K · Expanded thread | Retain algebra beside geometry. Show a long proof, wide matrix, multiline integral and graph. Render answer math; keep reasoning visibly separate as plain text, with an explicit expand/collapse control for long traces. Preserve draft and reading position on return. |
| L–P · Settings | Lead Tutor with teaching style, explanation depth, hints, reasoning and study-history preferences. Move prompt, sampling and memory limits under Advanced. Match navigation descriptions to content. Keep provider/model choice discoverable. Distinguish autosave from explicit API-key save, including errors. Replace plugin internals with student-facing effects. |

**Hint example for I–J:** The current second hint gives the full factorization. For the matrix with rows (2, 1) and (1, 2), ask in order: “What makes a matrix singular?” → “Which entries change in A − λI?” → “Where do you see a difference of squares?” → show setup and factorization, leaving the roots to the student. Reveal one step at a time.

**Replace “Local only” on P:** “Your library, reading progress and conversation history are stored locally. When you use the tutor, your question and included context are sent to your configured AI provider.” Repeat the relevant disclosure at first send, especially for screenshots and personal notes.

## Desktop constraints and missing states

The [desktop window configuration](../../../mathmate/src-tauri/tauri.conf.json) defaults to 1200 × 800 and permits 900 × 600. On F, the fixed page, rail and side padding alone total 1226 px. Toolbar, top inset and rail reach 876 px. Do not scale the entire 1440 board down.

| Draw at | Layout to demonstrate |
|---|---|
| 1440 × 900 and 1280 × 800 | Docked, resizable rail; flexible gutters; page remains readable. Show a dark variant with an explicit PDF treatment. |
| 1200 × 800 | Reduce margins before shrinking math. Constrain rail height to the window, scroll its content, keep the composer reachable. Show Notes and Tutor alternatives. |
| 900 × 600 | Switch views or overlay the rail; compact the toolbar. Show return to the same selection and unsent draft. No clipped controls or competing side panels. |

Try 15–16 px tutor prose with 23–25 px leading. Reserve 12 px for secondary metadata. Give small icons 28–32 px hit areas and the send control 32–36 px. Show keyboard focus, larger UI text, and local scrolling for wide math. Do not change a PDF’s typography to simulate zoom.

### Additional workflow coverage

- **First launch:** empty Desk → add local book or browse free books → read without an API key → configure a provider on first tutor use. Show missing key, streaming, stop, interrupted reply and retry without losing the draft.
- **Without a book:** secondary **Ask a question** on Desk → standalone thread → math editor with matrix and multiline preview. Show project-scoped thread search across books, session history and branching. Provide a discoverable secondary route to saved memories, context usage and cost.
- **Practice:** enter independently of a book, revisit a problem previously solved with hints, check a fresh attempt and optionally save it to the active vault. Show how to resume from Desk.

## Acceptance walkthroughs

A reviewer should be able to follow each sequence across named frames without guessing what was sent, saved or lost:

1. Start with no project vault or provider key, open a book, read, then ask for help. Recover from a missing key and interrupted response.
2. Read p. 128 beside the old p. 126 thread. Attach a screenshot and note excerpt, remove one, send, inspect the source, expand the thread and return to the same passage.
3. Link two vaults, edit a note, switch with unsaved work, handle a failed save, retry, then unlink one folder without deleting files. Verify the displayed destination at each step.
4. Submit an attempt, use two hints, revise, check work, save to the active vault and revisit independently from Practice.
5. Repeat the reader-to-notes transition at the default and minimum window sizes. Confirm the screenshots show a reachable composer, legible equations and an obvious exit.

In the handoff back, distinguish **shown in Paper** from **requires runtime verification**: keyboard navigation, resizing, persistence, actual provider payloads, vault permissions, streaming and PDF rendering need implementation checks.