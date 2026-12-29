# MathMate Project Dashboard

Entry point for the MathMate development vault. **Planned work lives in exactly one file: [[Roadmap]]** — this page only indexes it.

## Current Status (2026-12-21)
- ✅ Shipped through Phase 17A: streaming chat, segment timeline, tool loop, Synapse MCP vaults, multi-vault projects, PDF Book tab, textbook catalog + full-text search, competitive-math suite, pedagogical system prompt.
- 🔧 Next: **Phase 19 — correctness & data-integrity defect queue** (19A–19J, ordered). Ten audit findings, all still present on `main`.
- 📋 After that: Phase 17 (pedagogy), Phase 18 (DeepTutor adoption candidates, not approved), and Phase 20 (Pi Roam multiplayer sessions, not approved).
- 🧪 **Builds/tests green locally (2026-12-21):** `npm test` 272 passed, `npm run build` warning-free, `cargo test` 181 passed / 1 ignored, `cargo clippy` and `cargo fmt --check` clean, `npm audit` and `cargo audit` report 0 vulnerabilities (one unmaintained `chrono` warning). See [[Testing_Audit_2026-12]].
- ⚠️ No CI workflow yet. Linux builds need Tauri system packages (`libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `libdbus-1-dev`, etc.); remaining major dependency upgrades are listed in [[Testing_Audit_2026-12]].

## Project Management
- [[Roadmap]] — single source of truth for planned work
- [MathMate v3 — Reading desk: Paper design handoff](01_Design_Specs/Reading_Desk_Paper_Handoff.md) — review, notes and vaults, desktop layouts, and acceptance walkthroughs
- [[Design Specification]]
- [[Commercialization Strategy]] *(long-term)*
- [[Implementation_ServiceLayerCompletion]] *(proposed)* — finish the Rust service-layer migration
- [[Implementation_LearnerModelAdoption]] *(proposed)*
- [[OpenWebUI_Adoption_Review]] *(proposed)* — patterns worth adopting from Open WebUI
- [[DeepTutor_Adoption_Review]] *(proposed)* — patterns worth adopting from DeepTutor
- [[PiRoam_Adoption_Review]] *(proposed)* — multiplayer sessions, roles, and shared-room design from Pi Roam
- [[AI_Education_Research_Update_2026-12]] — new research since Sep 2026: unassisted transfer, guardrails, engagement, teacher mediation
- [[Testing_Audit_2026-12]] — test/build audit, dependency security pass, remaining gaps
- [[Textbook_Catalog_Backlog]] — vetted source queue for catalog additions
- [Architecture Decision Records](adr/README.md)

## Development Logs
Recent entries — full history in `03_Dev_Logs/`:
- [[2026-12-29]] — free-textbook source links; Abakcus list vs catalog coverage re-check
- [[2026-12-24]] — UI extension registry spike (component tokens + slots; drop-in contributions)
- [[2026-12-21]] — Pi Roam adoption review; AI education research update; testing/build audit + dependency security pass
- [[2026-10-31]] — DeepTutor adoption review
- [[2026-10-25]] — Open WebUI adoption review
- [[2026-10-24]] — textbook catalog backlog
- [[2026-10-08]] — service-layer completion plan
- [[2026-09-01]] — pedagogical research review

## Release Notes
- [[CHANGELOG]]
- [[CHANGELOG_TEMPLATE]]

## Resources
- [GitHub Repo](https://github.com/steven/mathmate)
- [Architecture](../../docs/ARCHITECTURE.md)
- [Security & threat model](SECURITY.md)
- [AI Contributor Guide (AGENTS.md)](../../AGENTS.md)
