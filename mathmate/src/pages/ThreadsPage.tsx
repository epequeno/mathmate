import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, X } from "lucide-react";
import { useChatStore } from "../stores/chatStore";
import { useProjectStore } from "../stores/projectStore";
import { Sessions } from "../lib/api";
import { makeSessionHeader } from "../lib/types";
import type { SessionHeader } from "../lib/types";
import ProjectSwitcher from "../components/ProjectSwitcher";
import { bookTitleFromPath, formatRelativeTime } from "../lib/format";

export default function ThreadsPage() {
  const navigate = useNavigate();
  const currentProject = useProjectStore((s) => s.currentProject);
  const loadProjects = useProjectStore((s) => s.loadProjects);
  const sessionList = useChatStore((s) => s.sessionList);
  const loadSessions = useChatStore((s) => s.loadSessions);

  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [branchTitle, setBranchTitle] = useState("");
  const [branching, setBranching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void loadSessions();
    void loadProjects();
  }, [loadSessions, loadProjects]);

  const projectSessions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sessionList
      .filter((s) => !currentProject || !s.project_id || s.project_id === currentProject.id)
      .filter((s) => !q || s.title.toLowerCase().includes(q) || (s.model ?? "").toLowerCase().includes(q))
      .sort((a, b) => (b.updated_at > a.updated_at ? 1 : -1));
  }, [sessionList, currentProject, query]);

  const selected = projectSessions.find((s) => s.id === selectedId) ?? projectSessions[0] ?? null;

  useEffect(() => {
    if (selected && !branchTitle) {
      setBranchTitle(`Branch — ${selected.title || "Untitled thread"}`);
    }
  }, [selected?.id]);

  const groups = useMemo(() => {
    const map = new Map<string, SessionHeader[]>();
    for (const session of projectSessions) {
      const key = currentProject?.textbook_path ? bookTitleFromPath(currentProject.textbook_path) : "Standalone questions";
      const list = map.get(key) ?? [];
      list.push(session);
      map.set(key, list);
    }
    if (map.size === 0) return [] as { key: string; items: SessionHeader[] }[];
    return Array.from(map, ([key, items]) => ({ key, items }));
  }, [projectSessions, currentProject?.textbook_path]);

  const handleBranch = useCallback(async () => {
    if (!selected || branching) return;
    setBranching(true);
    setError(null);
    try {
      const source = await Sessions.load(selected.id);
      const header = makeSessionHeader({
        title: branchTitle.trim() || `Branch — ${selected.title}`,
        model: source.header.model,
        provider: source.header.provider,
        project_id: source.header.project_id ?? currentProject?.id,
        tutor_style: source.header.tutor_style,
      });
      let created = await Sessions.create(header, null);
      for (const message of source.messages) {
        created = await Sessions.append(created.header.id, {
          ...message,
          id: crypto.randomUUID(),
        });
      }
      await loadSessions();
      navigate(`/chat/${created.header.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBranching(false);
    }
  }, [selected, branchTitle, currentProject, branching, loadSessions, navigate]);

  return (
    <div className="page">
      <div className="page-inner">
        <div className="page-header">
          <div className="page-title-line">
            <h1 className="page-title">Threads</h1>
            <span className="page-subtitle">Search across books, session history and standalone questions.</span>
          </div>
          <div className="page-actions">
            <ProjectSwitcher />
            <button type="button" className="btn btn-primary" onClick={() => { void useChatStore.getState().newSession(currentProject?.id); navigate("/chat"); }}>
              New thread
            </button>
          </div>
        </div>

        <div className="threads-search-row">
          <div className="search-box" style={{ flex: 1 }}>
            <Search size={16} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search thread titles in this project" />
            {query && (
              <button type="button" className="icon-btn" style={{ width: 24, height: 24 }} onClick={() => setQuery("")}>
                <X size={13} />
              </button>
            )}
          </div>
          <span className="badge badge-accent">Project: {currentProject?.name ?? "No project"}</span>
        </div>

        <div className="threads-layout">
          <div className="threads-results">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 12.5, fontWeight: 500 }}>Results in {currentProject?.name ?? "project"}</span>
              <span className="field-caption">{projectSessions.length} {projectSessions.length === 1 ? "thread" : "threads"} · sorted by recent activity</span>
            </div>
            {error && <div className="error-box" style={{ fontSize: 12.5 }}>{error}</div>}
            {groups.length === 0 ? (
              <div className="notes-empty">
                <span className="circle"><Search size={19} /></span>
                <div style={{ fontSize: 14, fontWeight: 500 }}>No threads found</div>
                <p className="field-caption">Try a shorter search, or start a new thread.</p>
              </div>
            ) : (
              groups.map((group) => (
                <div key={group.key} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <div className="group-label">{group.key} · {group.items.length} thread{group.items.length === 1 ? "" : "s"}</div>
                  {group.items.map((session) => (
                    <button
                      key={session.id}
                      type="button"
                      className={`thread-result${selected?.id === session.id ? " active" : ""}`}
                      onClick={() => {
                        setSelectedId(session.id);
                        setBranchTitle(`Branch — ${session.title || "Untitled thread"}`);
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                        <span style={{ fontFamily: "var(--font-display)", fontSize: 16, fontWeight: 500, lineHeight: "22px" }}>
                          {session.title || "Untitled thread"}
                        </span>
                        <span className="field-caption" style={{ whiteSpace: "nowrap" }}>
                          {formatRelativeTime(session.updated_at)}
                        </span>
                      </div>
                      <span className="field-caption">
                        {session.model || "default model"} · {session.hints_used ? `${session.hints_used} hints used` : "Tutor thread"}
                      </span>
                      <div style={{ display: "flex", gap: 12, alignItems: "center", paddingTop: 2 }}>
                        <span
                          className="link"
                          style={{ fontSize: 12 }}
                          onClick={(e) => {
                            e.stopPropagation();
                            void useChatStore.getState().openSession(session.id);
                            navigate(`/chat/${session.id}`);
                          }}
                        >
                          Open thread →
                        </span>
                        <span className="field-caption" style={{ fontSize: 11.5 }}>Branch from here</span>
                      </div>
                    </button>
                  ))}
                </div>
              ))
            )}
          </div>

          <aside className="threads-side">
            <div style={{ fontFamily: "var(--font-display)", fontSize: 18, fontWeight: 500 }}>Branch from this thread</div>
            <p className="field-caption" style={{ fontSize: 12.5, lineHeight: "18px" }}>
              Keep the earlier messages and page context, then ask a different follow-up. The original thread stays unchanged.
            </p>
            <div className="field-label">Branch point</div>
            <div className="muted-box" style={{ fontSize: 12.5 }}>
              {selected ? `${selected.title || "Untitled thread"} · ${formatRelativeTime(selected.updated_at)}` : "Select a thread from the list"}
            </div>
            <div className="field-label">Branch title</div>
            <input
              className="input"
              value={branchTitle}
              onChange={(e) => setBranchTitle(e.target.value)}
              disabled={!selected}
              placeholder="Branch title"
            />
            <div className="accent-box" style={{ fontSize: 12, lineHeight: "17px" }}>
              Search is project-scoped: only {currentProject?.name ?? "this project"} books and sessions are shown. Switching the project changes the scope.
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" className="btn btn-primary" disabled={!selected || branching} onClick={() => void handleBranch()}>
                {branching ? "Creating…" : "Create branch"}
              </button>
              {selected && (
                <button type="button" className="btn btn-secondary" onClick={() => { void useChatStore.getState().openSession(selected.id); navigate(`/chat/${selected.id}`); }}>
                  Open thread
                </button>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
