import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { open } from "@tauri-apps/plugin-dialog";
import {
  AlertTriangle,
  BookOpen,
  ChevronRight,
  FolderOpen,
  Plus,
  RefreshCw,
  Search,
  Upload,
} from "lucide-react";
import { useProjectStore } from "../stores/projectStore";
import { useConfigStore } from "../stores/configStore";
import { Files, Textbook } from "../lib/api";
import type { MathProject, TextbookMetadata } from "../lib/types";
import {
  bookTitleFromPath,
  coverColor,
  formatBytes,
  formatRelativeTime,
} from "../lib/format";
import ProjectSwitcher from "../components/ProjectSwitcher";

export default function LibraryPage() {
  const navigate = useNavigate();
  const projects = useProjectStore((s) => s.projects);
  const currentProject = useProjectStore((s) => s.currentProject);
  const createProject = useProjectStore((s) => s.createProject);
  const updateProject = useProjectStore((s) => s.updateProject);
  const setCurrentProject = useProjectStore((s) => s.setCurrentProject);
  const loadProjects = useProjectStore((s) => s.loadProjects);
  const bookPositions = useConfigStore((s) => s.appConfig?.ui?.book_positions);

  const books = useMemo(() => projects.filter((p) => Boolean(p.textbook_path)), [projects]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [metadata, setMetadata] = useState<TextbookMetadata | null>(null);
  const [metaLoading, setMetaLoading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selected = books.find((b) => b.id === selectedId) ?? books.find((b) => b.id === currentProject?.id) ?? books[0] ?? null;

  useEffect(() => {
    if (selected?.id && selected.id !== selectedId) setSelectedId(selected.id);
  }, [selected?.id]);

  useEffect(() => {
    let cancelled = false;
    if (!selected?.textbook_path) {
      setMetadata(null);
      return;
    }
    setMetaLoading(true);
    Textbook.readMetadata(selected.textbook_path)
      .then((meta) => {
        if (!cancelled) setMetadata(meta);
      })
      .catch(() => {
        if (!cancelled) setMetadata(null);
      })
      .finally(() => {
        if (!cancelled) setMetaLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selected?.textbook_path]);

  const handleAddFiles = useCallback(async () => {
    setAdding(true);
    setError(null);
    try {
      const picked = await open({
        multiple: false,
        filters: [{ name: "PDF", extensions: ["pdf"] }],
      });
      if (typeof picked !== "string") return;
      let project = currentProject;
      if (!project) {
        project = await createProject({ name: bookTitleFromPath(picked) });
        setCurrentProject(project);
      }
      await updateProject({ ...project, textbook_path: picked });
      await loadProjects();
      const refreshed = useProjectStore.getState().projects.find((p) => p.id === project.id);
      if (refreshed) setCurrentProject(refreshed);
      setSelectedId(project.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setAdding(false);
    }
  }, [currentProject, createProject, setCurrentProject, updateProject, loadProjects]);

  const handleRemove = useCallback(async () => {
    if (!selected) return;
    setRemoving(true);
    try {
      const next: MathProject = { ...selected, textbook_path: undefined };
      await updateProject(next);
      await loadProjects();
      const refreshed = useProjectStore.getState().projects.find((p) => p.id === selected.id);
      if (refreshed) setCurrentProject(refreshed);
      setConfirmRemove(false);
      setSelectedId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setRemoving(false);
    }
  }, [selected, updateProject, loadProjects, setCurrentProject]);

  const handleReveal = useCallback(async () => {
    if (!selected?.textbook_path) return;
    try {
      await Files.openPath(selected.textbook_path, selected.id, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [selected]);

  const handleRescan = useCallback(() => {
    void loadProjects();
    if (selected?.textbook_path) {
      void Textbook.readMetadata(selected.textbook_path).then(setMetadata).catch(() => {});
    }
  }, [loadProjects, selected?.textbook_path]);

  const visibleBooks = books.filter((book) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    const title = bookTitleFromPath(book.textbook_path).toLowerCase();
    return (
      title.includes(q) ||
      book.name.toLowerCase().includes(q) ||
      (book.textbook_path ?? "").toLowerCase().includes(q)
    );
  });

  const savedPage = selected ? bookPositions?.[selected.id]?.page ?? 1 : 1;
  const totalPages = metadata?.page_count ?? 0;
  const percent = totalPages > 0 ? Math.min(100, Math.round((savedPage / totalPages) * 100)) : 0;
  const title = selected ? bookTitleFromPath(selected.textbook_path) : "";

  return (
    <div className="page">
      <div className="page-inner">
        <div className="page-header">
          <div className="page-title-line">
            <h1 className="page-title">Library</h1>
            <span className="page-subtitle">
              {books.length} {books.length === 1 ? "book" : "books"} in your local library
            </span>
          </div>
          <div className="page-actions">
            <ProjectSwitcher />
            <button type="button" className="link-muted" onClick={handleRescan}>
              <RefreshCw size={13} />
              Rescan
            </button>
            <button type="button" className="btn btn-primary" onClick={() => void handleAddFiles()} disabled={adding}>
              <Upload size={15} />
              {adding ? "Adding…" : "Add files"}
            </button>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <div className="search-box" style={{ width: 360, maxWidth: "100%" }}>
            <Search size={15} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title, project, or path"
              aria-label="Search library"
            />
          </div>
          <span className="field-caption">
            {visibleBooks.length} of {books.length} books · list view · sorted by recently opened
          </span>
        </div>

        {error && (
          <div className="error-box" style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5 }}>
            <AlertTriangle size={15} style={{ color: "var(--color-red)" }} />
            {error}
          </div>
        )}

        {books.length === 0 ? (
          <div className="empty-hero" style={{ alignSelf: "flex-start" }}>
            <div className="hero-icon">
              <BookOpen size={26} strokeWidth={1.6} />
            </div>
            <div style={{ fontFamily: "var(--font-display)", fontSize: 24, fontWeight: 500 }}>
              No books in your library yet
            </div>
            <p style={{ color: "var(--color-ink-muted)", fontSize: 14, lineHeight: "21px", maxWidth: 520 }}>
              Add a local PDF or browse free open textbooks. Each book stays attached to the project that studies it.
            </p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
              <button type="button" className="btn btn-primary btn-lg" onClick={() => void handleAddFiles()} disabled={adding}>
                <Plus size={16} />
                Add local book
              </button>
              <button type="button" className="btn btn-secondary btn-lg" onClick={() => navigate("/textbooks")}>
                <BookOpen size={16} />
                Browse open textbooks
              </button>
            </div>
          </div>
        ) : (
          <div className="library-layout">
            <div className="library-main">
              {visibleBooks.map((book) => {
                const bookTitle = bookTitleFromPath(book.textbook_path);
                const isSelected = selected?.id === book.id;
                return (
                  <button
                    key={book.id}
                    type="button"
                    className={`library-row${isSelected ? " selected" : ""}`}
                    onClick={() => setSelectedId(book.id)}
                  >
                    <div
                      className="library-thumb has-cover"
                      style={{ backgroundColor: coverColor(bookTitle), borderColor: "rgba(0,0,0,.08)" }}
                    >
                      <span style={{ fontFamily: "var(--font-display)", fontSize: 7, color: "#fff", textAlign: "center", padding: 2, lineHeight: "9px" }}>
                        {bookTitle}
                      </span>
                    </div>
                    <span className="library-info">
                      <span className="library-title">{bookTitle}</span>
                      <span className="library-meta">
                        {book.name} · {book.textbook_path} · {formatRelativeTime(book.updated_at)}
                      </span>
                    </span>
                    <span className="field-caption">
                      {bookPositions?.[book.id]?.page ? `p. ${bookPositions[book.id].page}` : "Unread"}
                    </span>
                    <ChevronRight size={15} style={{ color: "var(--color-ink-muted)" }} />
                  </button>
                );
              })}
            </div>

            {selected && (
              <aside className="inspector">
                <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
                  <div
                    className="book-cover medium"
                    style={{ backgroundColor: coverColor(title) }}
                  >
                    <span className="cover-title">{title}</span>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontFamily: "var(--font-display)", fontSize: 17, fontWeight: 500, lineHeight: "22px" }}>
                      {title}
                    </div>
                    <div className="field-caption">{selected.name}</div>
                    <div className="field-caption">Local PDF · {metadata ? formatBytes(metadata.file_size_bytes) : "—"}</div>
                  </div>
                  <button type="button" className="icon-btn" onClick={() => setSelectedId(null)} aria-label="Close inspector">
                    ×
                  </button>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: 13, fontWeight: 500 }}>
                      {totalPages > 0 ? `Page ${savedPage} of ${totalPages}` : `Page ${savedPage}`}
                    </span>
                    <span className="field-caption">{totalPages > 0 ? `${percent}% read` : "Reading position"}</span>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${percent}%` }} />
                  </div>
                </div>

                <div className="divider" />

                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <div className="detail-row">
                    <span className="label">Pages</span>
                    <span className="value">{metaLoading ? "Loading…" : totalPages > 0 ? String(totalPages) : "—"}</span>
                  </div>
                  <div className="detail-row">
                    <span className="label">Size</span>
                    <span className="value">{metadata ? formatBytes(metadata.file_size_bytes) : "—"}</span>
                  </div>
                  <div className="detail-row">
                    <span className="label">File</span>
                    <span className="value">{selected.textbook_path}</span>
                  </div>
                  <div className="detail-row">
                    <span className="label">Indexing</span>
                    <span className="value accent">Indexed when opened in the reader</span>
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      setCurrentProject(selected);
                      navigate("/book");
                    }}
                  >
                    Continue reading
                    <ChevronRight size={15} />
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => void handleReveal()}>
                    Reveal file
                  </button>
                </div>

                <div className="divider" />

                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                    <span style={{ fontSize: 13, fontWeight: 500 }}>Remove from library</span>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConfirmRemove(true)}>
                      Remove…
                    </button>
                  </div>
                  <p className="field-caption">
                    Removes this entry only. The PDF stays at {selected.textbook_path} and can be added again.
                    To delete the file itself, reveal it and remove it from disk. This cannot be undone.
                  </p>
                </div>
              </aside>
            )}
          </div>
        )}
      </div>

      {confirmRemove && selected && (
        <div className="modal-overlay" style={{ position: "fixed" }} onMouseDown={(e) => { if (e.target === e.currentTarget) setConfirmRemove(false); }}>
          <div className="modal-card" style={{ width: 500 }}>
            <div className="modal-icon"><FolderOpen size={19} /></div>
            <div className="modal-title">Remove from library?</div>
            <p style={{ fontSize: 13.5, lineHeight: "20px" }}>
              Remove “{bookTitleFromPath(selected.textbook_path)}” from {selected.name}?
            </p>
            <div className="muted-box" style={{ fontSize: 12.5, wordBreak: "break-all" }}>
              Files stay on disk at {selected.textbook_path}. You can add the book again later.
            </div>
            <div className="accent-box" style={{ fontSize: 12, lineHeight: "17px" }}>
              This changes only the library entry. Reading progress for this project is kept.
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setConfirmRemove(false)}>Cancel</button>
              <button type="button" className="btn btn-danger" onClick={() => void handleRemove()} disabled={removing}>
                {removing ? "Removing…" : "Remove from library"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
