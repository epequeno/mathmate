import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { open } from "@tauri-apps/plugin-dialog";
import {
  ArrowRight,
  BookOpen,
  Bookmark,
  Check,
  ChevronRight,
  Clock,
  FolderOpen,
  MessageSquare,
  Plus,
  RefreshCw,
  Upload,
} from "lucide-react";
import { useProjectStore } from "../stores/projectStore";
import { useChatStore } from "../stores/chatStore";
import { useConfigStore } from "../stores/configStore";
import { Sessions, Textbook, Files } from "../lib/api";
import type { MathProject, SessionHeader, TextbookMetadata } from "../lib/types";
import ProjectSwitcher from "../components/ProjectSwitcher";
import {
  bookTitleFromPath,
  coverColor,
  formatBytes,
  formatRelativeTime,
} from "../lib/format";

function BookCover({
  title,
  author,
  size = "large",
  color,
}: {
  title: string;
  author?: string;
  size?: "large" | "medium" | "small";
  color?: string;
}) {
  return (
    <div
      className={`book-cover ${size}`}
      style={{ backgroundColor: color ?? coverColor(title) }}
    >
      <span className="cover-title">{title}</span>
      {size !== "small" && author ? <span className="cover-author">{author}</span> : null}
    </div>
  );
}

async function readBookMeta(path?: string): Promise<TextbookMetadata | null> {
  if (!path) return null;
  try {
    return await Textbook.readMetadata(path);
  } catch {
    return null;
  }
}

export default function OverviewPage() {
  const navigate = useNavigate();
  const projects = useProjectStore((s) => s.projects);
  const currentProject = useProjectStore((s) => s.currentProject);
  const createProject = useProjectStore((s) => s.createProject);
  const updateProject = useProjectStore((s) => s.updateProject);
  const setCurrentProject = useProjectStore((s) => s.setCurrentProject);
  const bookPositions = useConfigStore((s) => s.appConfig?.ui?.book_positions);
  const sessionList = useChatStore((s) => s.sessionList);
  const newSession = useChatStore((s) => s.newSession);
  const [projectSessions, setProjectSessions] = useState<SessionHeader[]>([]);
  const [metadata, setMetadata] = useState<TextbookMetadata | null>(null);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (!currentProject) {
      setProjectSessions([]);
      return;
    }
    let cancelled = false;
    Sessions.list(currentProject.id)
      .then((rows) => {
        if (!cancelled) setProjectSessions(rows);
      })
      .catch(() => {
        if (!cancelled) setProjectSessions([]);
      });
    return () => {
      cancelled = true;
    };
  }, [currentProject?.id, sessionList.length]);

  useEffect(() => {
    let cancelled = false;
    readBookMeta(currentProject?.textbook_path).then((meta) => {
      if (!cancelled) setMetadata(meta);
    });
    return () => {
      cancelled = true;
    };
  }, [currentProject?.textbook_path]);

  const savedPage = currentProject ? bookPositions?.[currentProject.id]?.page ?? 1 : 1;
  const totalPages = metadata?.page_count ?? 0;
  const pagePercent = totalPages > 0 ? Math.min(100, Math.round((savedPage / totalPages) * 100)) : 0;

  const recentThreads = useMemo(() => {
    const source = projectSessions.length > 0 ? projectSessions : sessionList;
    return source
      .filter((s) => !currentProject || !s.project_id || s.project_id === currentProject.id)
      .slice(0, 3);
  }, [projectSessions, sessionList, currentProject]);

  const latestThread = recentThreads[0];
  const libraryBooks = useMemo(
    () => projects.filter((p) => Boolean(p.textbook_path)),
    [projects],
  );

  const ensureProject = useCallback(
    async (textbookPath?: string): Promise<MathProject> => {
      if (currentProject) return currentProject;
      const name = textbookPath ? bookTitleFromPath(textbookPath) : "My studies";
      return createProject({ name, textbookPath });
    },
    [currentProject, createProject],
  );

  const handleAddBook = useCallback(async () => {
    setAdding(true);
    try {
      const selected = await open({
        multiple: false,
        directory: false,
        filters: [{ name: "PDF", extensions: ["pdf"] }],
      });
      if (typeof selected !== "string") return;
      const project = await ensureProject(selected);
      await updateProject({ ...project, textbook_path: selected });
      setCurrentProject({ ...project, textbook_path: selected });
      navigate("/book");
    } catch (err) {
      console.error("[desk] add book failed:", err);
    } finally {
      setAdding(false);
    }
  }, [ensureProject, updateProject, setCurrentProject, navigate]);

  const handleAskWithoutBook = useCallback(async () => {
    const project = await ensureProject();
    setCurrentProject(project);
    await newSession(project.id);
    navigate("/chat");
  }, [ensureProject, setCurrentProject, newSession, navigate]);

  const openBook = useCallback(() => navigate("/book"), [navigate]);

  if (!currentProject || projects.length === 0) {
    return (
      <div className="page">
        <div className="page-inner">
          <div className="page-header">
            <div className="page-title-line">
              <h1 className="page-title">Desk</h1>
              <span className="page-subtitle">Start with a book, or ask a question.</span>
            </div>
            <div className="page-actions">
              <span className="field-caption">No vault linked · optional</span>
              <ProjectSwitcher />
            </div>
          </div>

          <div className="welcome-center">
            <div className="empty-hero">
              <div className="hero-icon">
                <BookOpen size={27} strokeWidth={1.6} />
              </div>
              <div style={{ fontFamily: "var(--font-display)", fontSize: 28, fontWeight: 500, lineHeight: "36px" }}>
                Your desk is empty
              </div>
              <p style={{ color: "var(--color-ink-muted)", fontSize: 15, lineHeight: "23px", maxWidth: 560 }}>
                Add a PDF from your computer or browse free open textbooks. Reading starts
                immediately — no account or API key needed.
              </p>
              <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", justifyContent: "center" }}>
                <button type="button" className="btn btn-primary btn-lg" onClick={() => void handleAddBook()} disabled={adding}>
                  <Upload size={16} />
                  {adding ? "Adding…" : "Add local book"}
                </button>
                <button type="button" className="btn btn-secondary btn-lg" onClick={() => navigate("/textbooks")}>
                  <BookOpen size={16} />
                  Browse open textbooks
                </button>
              </div>
              <button type="button" className="link" onClick={() => void handleAskWithoutBook()}>
                Ask a question without a book
                <ArrowRight size={14} />
              </button>
              <div className="accent-box" style={{ display: "flex", gap: 9, alignItems: "flex-start", width: "100%", marginTop: 4 }}>
                <Check size={15} style={{ color: "var(--color-accent)", flexShrink: 0, marginTop: 2 }} />
                <span style={{ fontSize: 12.5, lineHeight: "18px", textAlign: "left" }}>
                  You can read, select and save notes without an API key. The first time you ask the
                  tutor, MathMate helps you choose a provider and enter a key.
                </span>
              </div>
            </div>

            <div className="step-grid">
              {[
                ["Add a book", "Use a local PDF or a free open textbook."],
                ["Read and select", "Questions stay attached to the exact passage."],
                ["Ask when ready", "Configure a provider on first tutor use; your draft is kept."],
              ].map(([title, body], i) => (
                <div key={title} style={{ display: "flex", flexDirection: "column", gap: 4, textAlign: "left" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span className="step-number">{i + 1}</span>
                    <span style={{ fontSize: 13.5, fontWeight: 500 }}>{title}</span>
                  </div>
                  <span className="field-caption">{body}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const bookTitle = bookTitleFromPath(currentProject.textbook_path);
  const hasBook = Boolean(currentProject.textbook_path);

  return (
    <div className="page">
      <div className="page-inner">
        <div className="page-header">
          <div className="page-title-line">
            <h1 className="page-title">Desk</h1>
            <span className="page-subtitle">Your reading, questions and notes.</span>
          </div>
          <div className="page-actions">
            <span className="field-caption">Sorted by recent activity</span>
            <ProjectSwitcher />
          </div>
        </div>

        {hasBook ? (
          <div className="desk-card">
            <BookCover title={bookTitle} author="Local PDF" size="large" />
            <div style={{ flex: "1 1 280px", maxWidth: 320, minWidth: 240, display: "flex", flexDirection: "column" }}>
              <h2 style={{ fontFamily: "var(--font-display)", fontSize: 25, fontWeight: 500, lineHeight: "31px" }}>
                {bookTitle}
              </h2>
              <span style={{ color: "var(--color-ink-muted)", fontSize: 14, lineHeight: "20px", paddingTop: 6 }}>
                {metadata?.file_size_bytes ? `${formatBytes(metadata.file_size_bytes)} · Local PDF` : "Local PDF"}
              </span>
              <span style={{ color: "var(--color-ink-muted)", fontSize: 12, lineHeight: "16px", paddingTop: 2 }}>
                {currentProject.name}
              </span>
              <div style={{ display: "flex", flexDirection: "column", gap: 6, paddingTop: 16 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 14, fontWeight: 500 }}>
                    {totalPages > 0 ? `Page ${savedPage} of ${totalPages}` : `Page ${savedPage}`}
                  </span>
                  <span className="field-caption">{totalPages > 0 ? `${pagePercent}% read` : "Local file"}</span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${Math.max(pagePercent, totalPages > 0 ? 2 : 0)}%` }} />
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 7, paddingTop: 12 }}>
                <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--color-accent)" }} />
                <span className="field-caption">
                  {latestThread ? `Tutor · last asked · ${formatRelativeTime(latestThread.updated_at)}` : "Tutor · no questions yet"}
                </span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, paddingTop: 14, flexWrap: "wrap" }}>
                <button type="button" className="btn btn-primary btn-lg" onClick={openBook}>
                  Continue reading
                  <ArrowRight size={16} />
                </button>
                <button type="button" className="btn btn-secondary btn-lg" onClick={() => navigate("/practice")}>
                  Practice
                </button>
              </div>
            </div>

            <div style={{ flex: 1, minWidth: 300, display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--color-accent)" }} />
                  <span className="field-caption" style={{ fontWeight: 500 }}>Recent context</span>
                </div>
                <span className="field-caption">
                  {latestThread ? formatRelativeTime(latestThread.updated_at) : "No activity"}
                </span>
              </div>
              <p style={{ fontFamily: "var(--font-display)", fontSize: 16.5, lineHeight: "23px", paddingTop: 8 }}
              >
                {latestThread
                  ? `You're in ${bookTitle} at page ${savedPage}. Your latest thread is “${latestThread.title}”.`
                  : `You're in ${bookTitle}. Start reading or ask about a selected passage.`}
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: 4, paddingTop: 12, width: "100%" }}>
                {latestThread ? (
                  <button
                    type="button"
                    className="recap-row"
                    style={{ border: 0, background: "transparent" }}
                    onClick={() => navigate("/chat")}
                  >
                    <span className="recap-time">{formatRelativeTime(latestThread.updated_at)}</span>
                    <span className="recap-dot strong" />
                    <span className="recap-label strong">Tutor · {latestThread.title}</span>
                    <ArrowRight size={14} style={{ color: "var(--color-accent)" }} />
                  </button>
                ) : null}
                <button
                  type="button"
                  className="recap-row"
                  style={{ border: 0, background: "transparent" }}
                  onClick={openBook}
                >
                  <span className="recap-time">{hasBook ? formatRelativeTime(currentProject.updated_at) : "—"}</span>
                  <span className="recap-dot" />
                  <span className="recap-label">Read page {savedPage}</span>
                  <ArrowRight size={14} style={{ color: "var(--color-ink-muted)" }} />
                </button>
                <button
                  type="button"
                  className="recap-row"
                  style={{ border: 0, background: "transparent" }}
                  onClick={() => navigate("/practice")}
                >
                  <span className="recap-time">Practice</span>
                  <span className="recap-dot" />
                  <span className="recap-label">Revisit problems without a book</span>
                  <ArrowRight size={14} style={{ color: "var(--color-ink-muted)" }} />
                </button>
              </div>

              <div className="retry-box">
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 500 }}>Try a problem independently</div>
                  <div className="field-caption">Fresh attempts carry no score or streak.</div>
                </div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate("/practice")}>
                  Practice
                </button>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 8, paddingTop: 10 }}>
                <span className="link" style={{ fontSize: 12 }}>Up next</span>
                <span style={{ fontSize: 13.5, fontWeight: 500 }}>
                  {latestThread ? "Continue where you left off" : "Open your book"}
                </span>
                <ArrowRight size={14} style={{ color: "var(--color-ink-muted)" }} />
              </div>
            </div>
          </div>
        ) : (
          <div className="empty-hero" style={{ alignSelf: "flex-start" }}>
            <div className="hero-icon">
              <FolderOpen size={26} strokeWidth={1.6} />
            </div>
            <div style={{ fontFamily: "var(--font-display)", fontSize: 24, fontWeight: 500 }}>
              No book in {currentProject.name} yet
            </div>
            <p style={{ color: "var(--color-ink-muted)", fontSize: 14, lineHeight: "21px", maxWidth: 520 }}>
              Add a local PDF or choose a free open textbook. Notes and vaults stay separate from
              your book.
            </p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
              <button type="button" className="btn btn-primary btn-lg" onClick={() => void handleAddBook()} disabled={adding}>
                <Upload size={16} />
                {adding ? "Adding…" : "Add local book"}
              </button>
              <button type="button" className="btn btn-secondary btn-lg" onClick={() => navigate("/textbooks")}>
                <BookOpen size={16} />
                Browse open textbooks
              </button>
              <button type="button" className="btn btn-ghost btn-lg" onClick={() => void handleAskWithoutBook()}>
                Ask a question without a book
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
        )}

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <h2 style={{ fontFamily: "var(--font-display)", fontSize: 18, fontWeight: 500, lineHeight: "24px" }}>
            More in your library
          </h2>
          <button type="button" className="link" onClick={() => navigate("/library")}>
            Library
            <ArrowRight size={14} />
          </button>
        </div>

        <div className="desk-grid">
          {(libraryBooks.length > 0
            ? libraryBooks
            : projects.map((project) => ({ ...project, textbook_path: project.textbook_path }))
          )
            .slice(0, 8)
            .map((project) => {
              const title = project.textbook_path ? bookTitleFromPath(project.textbook_path) : `No book · ${project.name}`;
              return (
                <button
                  key={project.id}
                  type="button"
                  className="mini-book-row"
                  style={{ border: 0, background: "transparent", borderBottom: "1px solid var(--color-border)", textAlign: "left" }}
                  onClick={() => {
                    if (project.id !== currentProject.id) setCurrentProject(project);
                    navigate(project.textbook_path ? "/book" : "/textbooks");
                  }}
                >
                  <BookCover title={title} size="small" color={project.textbook_path ? coverColor(title) : "#e8eae3"} />
                  <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
                    <span className="mini-book-title">{title}</span>
                    <span className="field-caption">
                      {project.name} · {project.textbook_path ? "Local PDF" : "No book yet"}
                    </span>
                  </span>
                  <ChevronRight size={16} style={{ color: "var(--color-ink-muted)", flexShrink: 0 }} />
                </button>
              );
            })}
        </div>
      </div>
    </div>
  );
}
