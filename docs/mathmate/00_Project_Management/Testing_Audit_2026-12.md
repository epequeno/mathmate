# Testing & Build Audit — December 2026

**Date:** 2026-12-21
**Scope:** Audit the existing test suite, make frontend/Rust builds and tests clean, clear dependency advisories, and resolve warnings/deprecations/outdated dependencies where safe.
**Outcome:** Frontend and Rust checks are green and warning-free; `npm audit` and `cargo audit` report 0 vulnerabilities (one unmaintained-crate warning remains for `chrono`); remaining test gaps and major-version upgrades are recorded below.

---

## 1. Current verification results

### Frontend (`mathmate/`)

| Check | Result |
|---|---|
| `npm test` (Vitest 4.1.12) | **13 files, 272 tests passed** |
| `npm run build` (prebuild checks + `tsc` + Vite) | **passed with no warnings**; prebuild checks all OK (0 banned eval patterns in 147 files; 77 Rust commands == 77 TS `@command:` annotations; 0 raw invokes outside `lib/api/`; generated TS types present) |
| `npm audit` | **0 vulnerabilities** |
| `npm outdated` | remaining majors listed in §4 |

Cleanup performed: converted duplicate static/dynamic imports to static imports (removing all Vite "dynamically imported but also statically imported" warnings), moved the `vaultStore -> projectStore` passthrough into `VaultPage` (removing the store cycle), documented Vite's `chunkSizeWarningLimit: 5000` for Plotly's lazy ~4.8 MB chunk, and approved `esbuild`'s install script in `allowScripts` to clear the npm install-script warning.

### Rust (`mathmate/src-tauri/`)

| Check | Result |
|---|---|
| `cargo check` | **passed with no warnings** |
| `cargo test` | **181 passed, 0 failed, 1 ignored** (ignored: `mcp_client::tests::test_start_and_list_tools`, needs the external `synapse` binary) |
| `cargo audit` | **0 vulnerabilities**; 1 unmaintained-crate warning (`chrono 0.4.46`) |
| `cargo clippy --all-targets` | **clean** (0 warnings/errors) |
| `cargo fmt --check` | **clean** (rustfmt applied across Rust sources) |

`chrono` remains flagged as unmaintained because both direct code and `lopdf 0.48` depend on `chrono 0.4`; removing it would require replacing both direct timestamp usage and the PDF dependency. No known vulnerability applies.

### Test inventory

- **Frontend (272 tests):** `error`, `hintLadder`, `memorySafety`, `providers` (Anthropic conversion, OpenAI-compat parsing, SSE reader), `sanitize`, `toolFormat`, `turn/orchestrator` (unit + e2e), `turn/prompt`, `vault/normalize`, `stores/chatStore.phase`.
- **Rust (181 active tests):** strongest coverage in `book_stream` (21), `pathscope` (18), `services/memory` (15), `textbook_index` (11), `services/config` (9), `services/project` (9), `error` (9), `tools/calculate` (9), `tools/graph` (8), `services/path` (7), `services/session` (7), legacy `session` (7), `textbook_catalog` (8), plus tool and service modules. New `tools/math_expr` has 3 tests for parser precedence/functions/errors. `mcp_client` has one ignored integration test.

---

## 2. Testing gaps (prioritized)

1. **Store actions and integration paths (frontend).** `chatStore.phase.test.ts` covers the phase selectors, but `chatStore.sendMessage`/abort/error persistence, memory auto-store, `openSession`/restore, and the other stores (`configStore`, `projectStore`, `vaultStore`, `memoryStore`, `commandStore`, `critiqueStore`) have no direct tests. `Sessions`, `Config`, etc. wrappers have no argument-shape tests beyond the command-name script check (roadmap 19I).
2. **Rendering pipeline (frontend).** `renderMarkdown.ts` / `renderMath.ts` have no dedicated tests despite the mixed-markdown + KaTeX requirements in `AGENTS.md`; `sanitize` and `toolFormat` are well covered.
3. **Component/page behavior.** No React component tests (`@testing-library/react` not installed); UI state and accessibility behavior are only covered indirectly. This is lower priority than store/turn coverage.
4. **PDF import (Rust).** `pdf_import.rs` has one optional test that silently skips unless `MATHMATE_TEST_PDF` points at a local PDF. There is no checked-in small fixture or unit coverage for outline extraction/page resolution after the `lopdf` upgrades.
5. **Service/tool modules with zero tests (Rust).** `services/textbook.rs`, `services/vault.rs`, `services/wrapup.rs`, `services/problem_bank.rs`, `services/models.rs`, `tools/textbook_search.rs`, legacy `config.rs`/`project.rs`/`vault.rs`/`textbook.rs`, and `lib.rs` Tauri command wiring. Some legacy files are migration deletion candidates (see `Implementation_ServiceLayerCompletion.md`); `services/textbook.rs` and `tools/textbook_search.rs` are live and deserve tests (especially Unicode-safe search from roadmap 19B).
6. **CI enforcement.** The GitHub repo has no Actions workflows. `prebuild` runs the TS contract checks, but nothing runs `npm test`, `npm run build`, `cargo check`, `cargo test`, `cargo clippy`, `cargo fmt --check`, `npm audit`, or `cargo audit` on push/PR. Linux builds need Tauri system packages installed in CI.

---

## 3. Fixes applied during the audit and cleanup

- **Rust build prerequisites installed on this Linux host:** `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev`, `libxdo-dev`, `libsoup-3.0-dev`, `libdbus-1-dev`, `pkg-config`. Previous dev log note that `cargo check` was blocked by missing `dbus-1.pc` is resolved for this environment.
- **Stale catalog test fixed:** `test_known_entries_have_pdfs` assumed every entry had a PDF, but the expanded catalog includes valid HTML/free-online entries. Replaced with:
  - `test_entries_have_download_url` — every entry must have at least one of `pdf` / `epub` / `html`;
  - `test_html_only_entry_reports_no_pdf` — `download_textbook` returns a clear "no PDF download URL" error for an HTML-only entry.
- **Clippy error fixed:** `tools/graph.rs` test used `6.283185`; replaced with `std::f64::consts::TAU`.
- **Frontend dependency security pass:**
  - `npm audit fix` + `npm update` updated lockfile-pinned dependencies within existing ranges (Tauri JS packages, DOMPurify, PDF.js, React Router, Vite, Vitest, etc.).
  - Bumped `happy-dom` `^20.9.0` → `^21.0.4` (dev/test env; fixes high-severity advisories).
  - Bumped `katex` `^0.16.11` → `^0.18.10` (fixes prototype-pollution advisory; supports `marked-katex-extension` peer range `>=0.16 <0.19`; note `0.18.11` is deprecated upstream and `0.19.x` is outside the extension's peer range).
  - Bumped `marked` `^15.0.7` → `^18.4.2` and `marked-katex-extension` `^5.1.4` → `^5.1.13`; tests/build pass.
  - Final `npm audit`: **0 vulnerabilities**.
- **Rust dependency security pass:**
  - `cargo update` updated semver-compatible transitive dependencies (`serde_json`, `h2`, `cookie`, `crossbeam-epoch`, `url`, `quick-xml`, `rustls`, etc.).
  - Direct bumps for remaining advisories: `lopdf` 0.34→0.42 and then →0.48 (fixes stack-overflow advisory and removes unmaintained `ttf-parser`), `rusqlite` 0.31→0.43 and `r2d2_sqlite` 0.24→0.38 (fixes `libsqlite3-sys` SQLite advisory; version pair chosen because `r2d2_sqlite 0.38` requires `rusqlite ^0.43` while latest `rusqlite 0.44` uses a conflicting `libsqlite3-sys 0.41` links version).
  - Final `cargo audit`: **0 vulnerabilities**; `ttf-parser` warning gone; `chrono` unmaintained warning remains (transitive + direct).
  - Note: `cargo outdated` itself currently errors on the `rusqlite`/`r2d2_sqlite`/`libsqlite3-sys` links conflict when trying to resolve latest versions; outdated direct deps were checked against crates.io manually (see §4).
- **Rust evaluator warning cleared:** removed `meval 0.2.0` (latest version still pulls `nom 1.2.4`, which triggers a future-incompatibility warning) and added internal `tools/math_expr.rs` — a small safe recursive-descent numeric evaluator used by `calculate` and `graph`, supporting the same arithmetic/trig/log/sqrt/constant surface plus `log`/`log2`/`log10`, with 3 unit tests.
- **Clippy/format cleanup:** applied `cargo clippy --fix` for mechanical lints, manually addressed the remaining pointer/sort/default/duplicate-block/strip-prefix/test-unwrap/too-many-arguments warnings, and ran `cargo fmt`; `cargo clippy --all-targets` and `cargo fmt --check` are now clean.
- **Frontend warning cleanup:** removed duplicate dynamic/static imports (12 call sites across `App`, `AssistantBubble`, `ProofCritiquePanel`, `commandStore`, `vaultStore`/`VaultPage`, `OverviewPage`, `PracticePage`, `ChatInput`, `TextbookTab`, `VaultSettingsTab`, `WelcomePage`), typed the hint-outcome catch as `unknown`, and removed the `vaultStore` → `projectStore` circular passthrough by calling `useProjectStore` directly from `VaultPage`.
- **Tauri generated schema files refreshed** by the build after the Tauri crate update (`gen/schemas/acl-manifests.json`, `desktop-schema.json`, new `linux-schema.json`).

---

## 4. Outdated dependencies remaining (not upgraded)

### npm — major versions available

| Package | Current | Latest | Notes |
|---|---|---|---|
| `@vitejs/plugin-react` | 4.7.0 | 6.3.1 | follow Vite major |
| `vite` | 6.4.6 | 8.4.5 | security-fixed at 6.4.6; major migration later |
| `vitest` | 4.1.12 | 5.1.2 | security-fixed; major migration later |
| `typescript` | 5.9.3 | 7.1.2 | major compiler upgrade |
| `katex` | 0.18.10 | 0.19.1 | blocked by `marked-katex-extension` peer `<0.19`; advisory already fixed |
| `plotly.js-dist-min` | 3.7.0 | 4.3.1 | major charting library |

All other tracked npm dependencies were updated within their ranges. `npm audit` reports 0 vulnerabilities.

### Cargo — direct dependencies with newer stable versions

| Crate | Manifest / locked | Latest stable | Notes |
|---|---|---|---|
| `rusqlite` | 0.43.0 | 0.44.0 | held by `r2d2_sqlite 0.38` requirement (`^0.43`) |
| `reqwest` | 0.12.x | 0.13.5 | major |
| `rand` | 0.8.x | 0.10.5 | major |
| `sha2` | 0.10.x | 0.11.3 | major |
| `base64` | 0.22.x | 0.23.1 | major |
| `ts-rs` | 10.x | 12.0.1 | optional feature export tooling |
| `walkdir` | 2.5.1 | 3.1.1 | major |

`lopdf` is now on 0.48 (latest). `cargo audit` reports one unmaintained-crate warning: `chrono 0.4.46` (no known vulnerabilities; also required by `lopdf`).

---

## 5. Recommended next steps

1. Add a GitHub Actions CI workflow: `npm ci && npm test && npm run build`, plus Ubuntu Tauri dev packages and `cargo check && cargo test && cargo clippy --all-targets -- -D warnings && cargo fmt --check`, plus `npm audit` / `cargo audit` on schedule.
2. Add frontend tests for `chatStore` actions (send/abort/error/session lifecycle), rendering (`renderMarkdown`/`renderMath`), and API wrapper argument keys (roadmap 19I).
3. Add a small checked-in PDF fixture (or generate a minimal PDF in-test) for `pdf_import` TOC extraction; add tests for `tools/textbook_search` (including Unicode boundaries per 19B) and `services/textbook`.
4. Schedule major-version upgrades as separate tasks (Vite/Vitest/TypeScript first; Plotly; Rust majors such as `reqwest`/`rand`/`sha2`/`base64`/`ts-rs`/`walkdir`).
5. Track a future migration away from `chrono` if a maintained replacement is adopted (requires changing both direct timestamp code and `lopdf`'s dependency path).
