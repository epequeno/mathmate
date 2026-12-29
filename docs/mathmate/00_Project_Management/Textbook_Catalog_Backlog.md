# Free Textbook Catalog — Candidate Sources

**Purpose:** queue of external lists to mine for
`mathmate/src-tauri/resources/textbook-catalog.json`. Sources here are
**unreviewed**; nothing enters the catalog until it passes the workflow in
`AGENTS.md` §10 (verify URL, license, and metadata; dedupe; validate JSON).

**Current catalog:** 142 entries (2026-11-19). The Abakcus pass added 81
entries, so coverage is now broad: calculus (31), `other` (16), discrete math
(12), statistics (12), algebra (10), real analysis (9), linear algebra (8),
differential equations (6), number theory (6), probability (5), geometry (5),
proofs (5), and applied math (5).

## Source queue

| Source | Noted | Status | Scope |
|---|---|---|---|
| [Free Math Textbooks from University Mathematicians — Abakcus](https://abakcus.com/book-lists/free-math-textbooks) | 2026-10-24 | Mined 2026-11-19 | 124 titles; 81 added, 23 already in catalog, 20 skipped |

## Abakcus — Free Math Textbooks from University Mathematicians

- **URL:** https://abakcus.com/book-lists/free-math-textbooks
- **Noted:** 2026-10-24
- **Status:** mined 2026-11-19; every added link checked, dead mirrors and auxiliary notes dropped.
- **What it is:** curated list of university-level free math books, grouped by
  subject. Each entry links out to the author/host page (or a print copy).

### Coverage vs. current catalog

| Group on source page | Titles listed | Current catalog entries in corresponding subject |
|---|---:|---:|
| Algebra | 16 | 10 `algebra`, 2 `abstract-algebra` |
| Linear Algebra | 6 | 8 |
| Calculus | 28 | 31 |
| Analysis | 12 | 9 (`real-analysis`) |
| Differential Equations | 8 | 6 |
| Number Theory | 6 | 6 |
| Discrete Mathematics and Combinatorics | 10 | 12 (`discrete-math`) |
| Proofs and Foundations | 6 | 5 (`proofs`) |
| Geometry and Trigonometry | 5 | 5 (`geometry`) |
| Probability | 7 | 5 |
| Statistics and Data Science | 12 | 12 |
| Applied and Engineering Mathematics | 5 | 5 (`applied-math`) |
| General and Popular Mathematics | 3 | 16 `other` (shared with other topics) |

Counts are catalog-wide, not only entries from this source.

### Caveats before adding anything

- **Mixed link quality:** the page includes Amazon print listings (27 links)
  and Scribd copies (3 links) alongside free PDFs. Only free, open-access
  sources belong in the catalog; never add paywalled or unofficial copies.
- **License metadata is absent:** the source page does not state licenses,
  editions, file sizes, or page counts. Capture these from the host page.
- **Likely duplicates:** several entries probably overlap existing catalog
  books (e.g. Active Calculus, APEX Calculus, CLP, OpenStax titles). Dedupe by
  title, author, and URL first.
- **Taxonomy mismatch:** "Proofs and Foundations" and "Applied and Engineering
  Mathematics" have no dedicated subject tag; they would land in `other`
  unless the taxonomy is deliberately extended.

### Review outcome (2026-11-19)

The full list was extracted and deduped, not sampled: 124 titles yielded 23
already in the catalog and 101 candidates, of which 81 were added (61 → 142
entries). Subject coverage now includes dedicated `proofs` and `applied-math`
tags, and `geometry` was added to the catalog filter.

Twenty candidates were dropped:

- **6 Ash titles** (`Abstract Algebra`, `Commutative Algebra`, `Complex
  Variables`, `Real Variables`, `Algebraic Number Theory`, `Basic Probability
  Theory`): the author's UIUC pages now 404; the remaining copies are
  unofficial mirrors or archive.org lending copies.
- **5 CK-12 titles**: only S3/Wikimedia/archive mirrors are available; no
  canonical author-hosted file.
- **4 auxiliary notes/manuals**: Lagrange multipliers, improper integrals,
  `A Summary of Calculus`, and Trench's differential-equations solutions
  manual are supplements, not textbooks.
- **1 duplicate variant**: Trench's Ximera *Differential Equations: An
  Interactive Introduction* is the same book as the cataloged
  `trench-diff-eq`.
- **1 dead source**: Pfeiffer's *Applied Probability* — the OpenStax CNX file
  is gone and the Open Textbook Library page has no book file.
- **1 mirror-only title**: Lavine's *Introduction to Statistical Thought* —
  only a Scribd copy remains; the Duke PDF is gone.
- **1 unreachable host**: Connell's *Elements of Abstract and Linear
  Algebra* — the Miami server did not respond.
- **1 unofficial copy**: Dawkins's *Linear Algebra* — Lamar has no linear
  algebra course page, and the listed Cornell PDF is a course copy.

Two official sources are browser-accessible but reject command-line HEAD/GET
with 403 (Sundstrom at GVSU ScholarWorks, ESL at `hastie.su.domains`); they
were kept with their official landing pages. All other added links returned
HTTP 200 when verified.
