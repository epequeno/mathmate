import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BookOpen, Check, ChevronDown, Download, RefreshCw, Search, Plus, X } from "lucide-react";
import { Textbook } from "../lib/api";
import type { TextbookCatalogEntry } from "../lib/types";
import { subjectLabel } from "../lib/textbookLicenses";
import { useProjectStore } from "../stores/projectStore";
import { toAppError } from "../lib/error";
import { bookTitleFromPath, coverColor, formatBytes } from "../lib/format";
import { FreeTextbookSources } from "../components/FreeTextbookSources";

const SUBJECTS = [
  "all",
  "linear-algebra",
  "calculus",
  "analysis",
  "abstract-algebra",
  "probability",
  "statistics",
  "differential-equations",
  "discrete-math",
  "geometry",
  "number-theory",
  "olympiad-general",
  "other",
];

export default function OpenTextbooksPage() {
  const navigate = useNavigate();
  const projects = useProjectStore((s) => s.projects);
  const currentProject = useProjectStore((s) => s.currentProject);
  const loadProjects = useProjectStore((s) => s.loadProjects);
  const createProject = useProjectStore((s) => s.createProject);
  const setCurrentProject = useProjectStore((s) => s.setCurrentProject);

  const [entries, setEntries] = useState<TextbookCatalogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [subject, setSubject] = useState("all");
  const [sort, setSort] = useState<"title" | "recent">("title");
  const [downloading, setDownloading] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [lastAdded, setLastAdded] = useState<string | null>(null);

  const loadCatalog = useCallback(() => {
    setLoading(true);
    setLoadError(null);
    Textbook.listCatalog()
      .then((rows) => {
        setEntries(rows);
        setLoading(false);
      })
      .catch((err) => {
        setLoadError(toAppError(err).message);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const inLibrary = useCallback(
    (entry: TextbookCatalogEntry) => {
      const needle = entry.id.toLowerCase();
      const titleNeedle = entry.title.toLowerCase().replace(/[^a-z0-9]+/g, " ");
      return projects.some((p) => {
        if (!p.textbook_path) return false;
        const path = p.textbook_path.toLowerCase();
        const title = bookTitleFromPath(p.textbook_path).toLowerCase().replace(/[^a-z0-9]+/g, " ");
        return path.includes(needle) || title.includes(titleNeedle);
      });
    },
    [projects],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = entries.filter((entry) => {
      if (subject !== "all" && entry.subject !== subject) return false;
      if (!q) return true;
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.authors.some((a) => a.toLowerCase().includes(q)) ||
        entry.description.toLowerCase().includes(q) ||
        subjectLabel(entry.subject).toLowerCase().includes(q)
      );
    });
    if (sort === "title") {
      return rows.sort((a, b) => a.title.localeCompare(b.title));
    }
    return [...rows].reverse();
  }, [entries, search, subject, sort]);

  const featured = useMemo(
    () => entries.find((e) => /book of proof/i.test(e.title)) ?? entries[0] ?? null,
    [entries],
  );

  const handleAdd = useCallback(
    async (entry: TextbookCatalogEntry) => {
      setDownloading((prev) => ({ ...prev, [entry.id]: true }));
      setErrors((prev) => ({ ...prev, [entry.id]: "" }));
      try {
        let project = currentProject;
        if (!project) {
          project = await createProject({ name: entry.title });
          setCurrentProject(project);
        }
        await Textbook.download(entry.id, "pdf", project.id);
        await loadProjects();
        const refreshed = useProjectStore.getState().projects.find((p) => p.id === project.id);
        if (refreshed) setCurrentProject(refreshed);
        setLastAdded(entry.title);
        setTimeout(() => setLastAdded(null), 4000);
      } catch (err) {
        setErrors((prev) => ({ ...prev, [entry.id]: toAppError(err).message }));
      } finally {
        setDownloading((prev) => ({ ...prev, [entry.id]: false }));
      }
    },
    [currentProject, createProject, setCurrentProject, loadProjects],
  );

  return (
    <div className="page">
      <div className="page-inner">
        <div className="page-header">
          <div className="page-title-line">
            <h1 className="page-title">Open textbooks</h1>
            <span className="page-subtitle">
              Free, open-access books · {projects.filter((p) => p.textbook_path).length} already in your library
            </span>
          </div>
          <div className="page-actions">
            <a className="link-muted" href="#free-textbook-lists">
              More free lists
            </a>
            <button type="button" className="link" onClick={() => navigate("/library")}>
              Library →
            </button>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <div className="search-box" style={{ width: 340, maxWidth: "100%" }}>
            <Search size={15} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search free textbooks"
              aria-label="Search free textbooks"
            />
            {search && (
              <button type="button" className="icon-btn" style={{ width: 22, height: 22 }} onClick={() => setSearch("")}>
                <X size={13} />
              </button>
            )}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12 }}>
              <span style={{ color: "var(--color-ink-muted)" }}>Subject</span>
              <select className="select" style={{ width: "auto", height: 32 }} value={subject} onChange={(e) => setSubject(e.target.value)}>
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>{s === "all" ? "All" : subjectLabel(s as TextbookCatalogEntry["subject"])}</option>
                ))}
              </select>
            </label>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12 }}>
              <span style={{ color: "var(--color-ink-muted)" }}>Sort</span>
              <select className="select" style={{ width: "auto", height: 32 }} value={sort} onChange={(e) => setSort(e.target.value as "title" | "recent")}>
                <option value="title">Title A–Z</option>
                <option value="recent">Recently added</option>
              </select>
            </label>
          </div>
        </div>

        {lastAdded && (
          <div className="accent-box" style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5 }}>
            <Check size={15} style={{ color: "var(--color-accent)" }} />
            “{lastAdded}” was added to your library.
            <button type="button" className="link" style={{ marginLeft: "auto", fontSize: 12 }} onClick={() => navigate("/library")}>
              Open Library →
            </button>
          </div>
        )}

        {featured && (
          <div className="textbook-feature">
            <div className="book-cover" style={{ width: 72, height: 106, padding: 8, backgroundColor: coverColor(featured.title) }}>
              <span className="cover-title" style={{ fontSize: 11, lineHeight: "14px" }}>{featured.title}</span>
              <span className="cover-author" style={{ fontSize: 7.5 }}>{featured.authors[0]}</span>
            </div>
            <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
              <div className="textbook-feature-title">{featured.title}</div>
              <div className="textbook-feature-muted">
                {featured.authors.join(", ")}
                {featured.edition ? ` · ${featured.edition}` : ""}
                {featured.page_count_hint ? ` · ${featured.page_count_hint} pages` : ""}
              </div>
              <div className="textbook-feature-body">{featured.description}</div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-start", flexShrink: 0 }}>
              {inLibrary(featured) ? (
                <span className="badge" style={{ background: "rgba(255,255,255,.12)", color: "#fbfbf6", borderColor: "transparent" }}>
                  <Check size={13} /> In library
                </span>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => void handleAdd(featured)}
                  disabled={Boolean(downloading[featured.id])}
                >
                  <Plus size={15} />
                  {downloading[featured.id] ? "Downloading…" : "Add to library"}
                </button>
              )}
              <button type="button" className="btn btn-ghost" style={{ color: "#c8d1ca" }} onClick={() => setSearch(featured.title)}>
                View details
              </button>
            </div>
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <span className="field-caption">
            {filtered.length} of {entries.length} open textbooks
          </span>
          <span className="field-caption">Sorted A → Z, top to bottom · one title per row</span>
        </div>

        {loading ? (
          <div className="notes-empty"><span className="field-caption">Loading open textbooks…</span></div>
        ) : loadError ? (
          <div className="error-box" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
            <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5 }}>{loadError}</span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={loadCatalog}>
              <RefreshCw size={13} /> Retry
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="notes-empty">
            <span className="circle"><Search size={19} /></span>
            <div style={{ fontSize: 14, fontWeight: 500 }}>No open textbooks match “{search.trim()}”</div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setSearch(""); setSubject("all"); }}>
              Clear filters
            </button>
          </div>
        ) : (
          <div>
            {filtered.map((entry) => {
              const isDownloading = Boolean(downloading[entry.id]);
              const error = errors[entry.id];
              const inLib = inLibrary(entry);
              return (
                <div key={entry.id} className="textbook-row">
                  <div
                    className="book-cover"
                    style={{ width: 42, height: 56, padding: 4, backgroundColor: coverColor(entry.title) }}
                  >
                    <span className="cover-title" style={{ fontSize: 7, lineHeight: "8.5px" }}>{entry.title}</span>
                  </div>
                  <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
                    <span className="textbook-row-title">{entry.title}</span>
                    <span className="library-meta">
                      {entry.authors.join(", ")} · {entry.description}
                    </span>
                    <span className="library-meta">
                      {subjectLabel(entry.subject)} · {entry.license.toUpperCase()} · {entry.page_count_hint ? `${entry.page_count_hint} pages` : "PDF"}
                      {entry.file_size_hint ? ` · ${formatBytes(entry.file_size_hint)}` : ""}
                    </span>
                  </div>
                  {error ? (
                    <div className="download-box">
                      <span style={{ color: "var(--color-red)", fontSize: 12, fontWeight: 500 }}>
                        Download failed — {error}
                      </span>
                      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                        <span className="field-caption" style={{ fontSize: 11.5 }}>Partial file removed</span>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => void handleAdd(entry)}>
                          <RefreshCw size={12} /> Retry download
                        </button>
                      </div>
                    </div>
                  ) : isDownloading ? (
                    <div className="download-box">
                      <span style={{ display: "flex", justifyContent: "space-between", width: "100%", fontSize: 12 }}>
                        <span style={{ fontWeight: 500 }}>Downloading…</span>
                        <span className="field-caption">Working</span>
                      </span>
                      <div className="progress-track">
                        <div className="progress-fill" style={{ width: "58%" }} />
                      </div>
                    </div>
                  ) : inLib ? (
                    <span className="badge badge-accent"><Check size={13} /> In library</span>
                  ) : (
                    <button type="button" className="btn btn-ghost" onClick={() => void handleAdd(entry)}>
                      <Download size={14} /> Add to library
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <FreeTextbookSources />
      </div>
    </div>
  );
}
