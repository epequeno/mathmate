import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { open } from "@tauri-apps/plugin-dialog";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronRight,
  Edit3,
  ExternalLink,
  FilePlus2,
  Folder,
  FileText,
  FolderOpen,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useProjectStore } from "../stores/projectStore";
import { useVaultStore, type NoteEntry } from "../stores/vaultStore";
import { useDebounce } from "../hooks/useDebounce";
import { SynapseBackend } from "../lib/vault";
import { Files } from "../lib/api";
import { renderMarkdown } from "../lib/renderMarkdown";
import { sanitize } from "../lib/sanitize";
import { ask } from "@tauri-apps/plugin-dialog";
import { formatRelativeTime } from "../lib/format";
import ProjectSwitcher from "../components/ProjectSwitcher";

type GuardAction =
  | { type: "select"; note: NoteEntry }
  | { type: "switchVault"; vaultId: string }
  | { type: "newNote" }
  | null;

export default function VaultPage() {
  const navigate = useNavigate();
  const currentProject = useProjectStore((s) => s.currentProject);
  const startSynapse = useProjectStore((s) => s.startSynapse);
  const checkSynapseStatus = useProjectStore((s) => s.checkSynapseStatus);
  const setActiveVault = useProjectStore((s) => s.setActiveVault);
  const addVault = useProjectStore((s) => s.addVault);

  const {
    notes,
    loading,
    error: vaultError,
    searchResults,
    searchQuery,
    selectedNote,
    backlinks,
    loadNotes,
    searchNotes,
    clearSearch,
    readNote,
    saveNote,
    createNote,
    deleteNote,
    loadBacklinks,
    runHealthCheck,
  } = useVaultStore();

  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query, 250);
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set());
  const [noteLoading, setNoteLoading] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [editContent, setEditContent] = useState("");
  const [draftDirty, setDraftDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<NoteEntry | null>(null);
  const [guardAction, setGuardAction] = useState<GuardAction>(null);
  const [newNoteOpen, setNewNoteOpen] = useState(false);
  const [newNoteTitle, setNewNoteTitle] = useState("");
  const [vaultMenuOpen, setVaultMenuOpen] = useState(false);
  const [continuedWithoutVault, setContinuedWithoutVault] = useState(false);
  const [chosenFolder, setChosenFolder] = useState<string | null>(null);
  const [linkingFolder, setLinkingFolder] = useState(false);

  const vaults = currentProject?.vaults ?? [];
  const activeVault = useMemo(() => {
    if (!currentProject) return null;
    return (
      vaults.find((v) => v.id === currentProject.active_vault_id) ??
      vaults[0] ??
      (currentProject.vault_path
        ? { id: "legacy", name: "Vault", path: currentProject.vault_path, kind: "legacy", read_only: false, position: 0 }
        : null)
    );
  }, [currentProject, vaults]);

  const vaultPath = activeVault?.path ?? "";

  // Ensure a vault backend exists (initial load does not run setCurrentProject).
  useEffect(() => {
    if (!currentProject || !vaultPath) return;
    if (!useVaultStore.getState().backend) {
      useVaultStore.getState().setBackend(new SynapseBackend());
    }
    checkSynapseStatus()
      .then(async () => {
        if (!useProjectStore.getState().synapseStatus.running) {
          await startSynapse().catch(() => {});
        }
        void runHealthCheck();
        void loadNotes();
      })
      .catch(() => {});
  }, [vaultPath, currentProject?.id, checkSynapseStatus, runHealthCheck, loadNotes, startSynapse]);

  useEffect(() => {
    if (debouncedQuery.trim()) {
      void searchNotes(debouncedQuery);
    } else {
      clearSearch();
    }
  }, [debouncedQuery, searchNotes, clearSearch]);

  // Expand all folders when notes first load.
  useEffect(() => {
    const folders = new Set<string>();
    for (const note of notes) {
      const idx = note.path.lastIndexOf("/");
      if (idx > 0) folders.add(note.path.slice(0, idx));
    }
    setExpandedFolders(folders);
  }, [notes.length]);

  // Handle pending note navigation (citations / wikilinks from other pages).
  useEffect(() => {
    const pending = useVaultStore.getState().pendingSelectPath;
    if (!pending) return;
    useVaultStore.getState().navigateToNote("");
    const entry = notes.find((n) => n.path === pending);
    if (entry) {
      void selectNote(entry);
    } else {
      void openNoteByPath(pending);
    }
  }, [notes.length]);

  const openNoteByPath = useCallback(
    async (path: string) => {
      setNoteLoading(true);
      setNoteError(null);
      try {
        await readNote(path);
        await loadBacklinks(path);
        setEditMode(false);
        setEditContent("");
        setDraftDirty(false);
        setSaveError(null);
      } catch (err) {
        setNoteError(String(err));
      } finally {
        setNoteLoading(false);
      }
    },
    [readNote, loadBacklinks],
  );

  const selectNote = useCallback(
    async (entry: NoteEntry) => {
      if (editMode && draftDirty && selectedNote?.path !== entry.path) {
        setGuardAction({ type: "select", note: entry });
        return;
      }
      await openNoteByPath(entry.path);
    },
    [editMode, draftDirty, selectedNote?.path, openNoteByPath],
  );

  const handleStartEdit = () => {
    if (!selectedNote) return;
    setEditContent(selectedNote.body);
    setEditMode(true);
    setDraftDirty(false);
    setSaveError(null);
  };

  const saveDraft = useCallback(async () => {
    if (!selectedNote) return false;
    setSaving(true);
    setSaveError(null);
    try {
      await saveNote(selectedNote.path, editContent);
      await readNote(selectedNote.path);
      setEditMode(false);
      setDraftDirty(false);
      await loadNotes();
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setSaveError(message || "The folder is read-only or unavailable. Nothing was written to disk; your draft is still in the editor.");
      return false;
    } finally {
      setSaving(false);
    }
  }, [selectedNote, editContent, saveNote, readNote, loadNotes]);

  const handleCancelEdit = () => {
    setEditMode(false);
    setEditContent("");
    setDraftDirty(false);
    setSaveError(null);
  };

  const runGuardedAction = useCallback(async (action: GuardAction) => {
    if (!action) return;
    if (action.type === "select") {
      await openNoteByPath(action.note.path);
    } else if (action.type === "switchVault") {
      const target = vaults.find((v) => v.id === action.vaultId);
      setEditMode(false);
      setEditContent("");
      setDraftDirty(false);
      setSaveError(null);
      useVaultStore.getState().setBackend(new SynapseBackend());
      await setActiveVault(action.vaultId);
      clearSearch();
      setQuery("");
      setVaultMenuOpen(false);
      if (target) {
        await loadNotes();
      }
    } else if (action.type === "newNote") {
      setEditMode(false);
      setEditContent("");
      setDraftDirty(false);
      setNewNoteOpen(true);
    }
    setGuardAction(null);
  }, [openNoteByPath, setActiveVault, loadNotes, vaults, clearSearch]);

  const requestNewNote = () => {
    if (editMode && draftDirty) {
      setGuardAction({ type: "newNote" });
      return;
    }
    setNewNoteOpen(true);
  };

  const handleCreateNote = async () => {
    const title = newNoteTitle.trim();
    if (!title) return;
    const result = await createNote(title, `# ${title}\n\n`);
    setNewNoteOpen(false);
    setNewNoteTitle("");
    if (result?.path) {
      const entry = { path: result.path, title };
      await openNoteByPath(entry.path);
    } else {
      await loadNotes();
    }
  };

  const handleDeleteNote = async () => {
    if (!deleteTarget) return;
    try {
      await deleteNote(deleteTarget.path);
      setDeleteTarget(null);
      setEditMode(false);
      setEditContent("");
      setDraftDirty(false);
    } catch (err) {
      setNoteError(err instanceof Error ? err.message : String(err));
      setDeleteTarget(null);
    }
  };

  const handleOpenExternal = async (note: NoteEntry) => {
    const fullPath = vaultPath ? `${vaultPath.replace(/\/$/, "")}/${note.path}` : note.path;
    try {
      await Files.openPath(fullPath, currentProject?.id, false);
    } catch (err) {
      if (!String(err).includes("outside allowed roots")) return;
      const confirmed = await ask(`Open this file outside the current project roots?\n\n${fullPath}`, {
        title: "Open External File",
        kind: "warning",
      });
      if (confirmed) {
        await Files.openPath(fullPath, currentProject?.id, true).catch(() => {});
      }
    }
  };

  const handleRefresh = async () => {
    try {
      await checkSynapseStatus();
      await startSynapse().catch(() => {});
      await runHealthCheck();
      await loadNotes();
    } catch {
      /* store surfaces error state */
    }
  };

  const handleChooseFolder = async () => {
    try {
      const selected = await open({ multiple: false, directory: true });
      if (typeof selected === "string") setChosenFolder(selected);
    } catch {
      // Browser/dev fallback
    }
  };

  const handleLinkFolder = async () => {
    if (!chosenFolder || !currentProject) return;
    setLinkingFolder(true);
    try {
      const name = chosenFolder.split(/[\\/]/).filter(Boolean).pop() ?? "Vault";
      await addVault(name, chosenFolder, "synapse");
      const updated = useProjectStore.getState().currentProject;
      const created = updated?.vaults.find((v) => v.path === chosenFolder);
      if (created) {
        useVaultStore.getState().setBackend(new SynapseBackend());
        await setActiveVault(created.id);
      }
      setChosenFolder(null);
      await loadNotes();
    } catch (err) {
      setNoteError(err instanceof Error ? err.message : String(err));
    } finally {
      setLinkingFolder(false);
    }
  };

  const openVault = (vaultId: string) => {
    if (editMode && draftDirty) {
      setGuardAction({ type: "switchVault", vaultId });
      setVaultMenuOpen(false);
      return;
    }
    void runGuardedAction({ type: "switchVault", vaultId });
  };

  function handleArticleClick(e: React.MouseEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement;
    const anchor = target.closest("a.wikilink") as HTMLAnchorElement | null;
    if (!anchor) return;
    e.preventDefault();
    const path = anchor.dataset.notePath;
    if (!path) return;
    if (editMode && draftDirty) {
      const entry = notes.find((n) => n.path === path) ?? { path, title: path };
      setGuardAction({ type: "select", note: entry });
      return;
    }
    void openNoteByPath(path);
  }

  const grouped = useMemo(() => {
    const groups: { folder: string; notes: NoteEntry[] }[] = [];
    const map = new Map<string, NoteEntry[]>();
    for (const note of notes) {
      const idx = note.path.lastIndexOf("/");
      const folder = idx > 0 ? note.path.slice(0, idx) : "";
      const list = map.get(folder) ?? [];
      list.push(note);
      map.set(folder, list);
    }
    for (const [folder, list] of map) {
      groups.push({ folder, notes: list.sort((a, b) => a.title.localeCompare(b.title)) });
    }
    return groups.sort((a, b) => (a.folder === "" ? -1 : b.folder === "" ? 1 : a.folder.localeCompare(b.folder)));
  }, [notes]);

  const listedNotes = searchQuery.trim() || query.trim()
    ? searchResults ?? []
    : notes.map((n) => ({ path: n.path, title: n.title, snippet: "" }));

  const noVault = !activeVault;

  if (!currentProject) {
    return (
      <div className="page">
        <div className="page-inner">
          <div className="page-header">
            <div className="page-title-line">
              <h1 className="page-title">Notes</h1>
              <span className="page-subtitle">Markdown notes in local folders you control.</span>
            </div>
            <ProjectSwitcher />
          </div>
          <div className="notes-empty" style={{ flex: 1 }}>
            <span className="circle"><FileText size={20} /></span>
            <div style={{ fontFamily: "var(--font-display)", fontSize: 22, fontWeight: 500 }}>No project selected</div>
            <p className="field-caption">Create or select a project to link a vault.</p>
          </div>
        </div>
      </div>
    );
  }

  if (noVault && !continuedWithoutVault) {
    return (
      <div className="page">
        <div className="page-inner">
          <div className="page-header">
            <div className="page-title-line">
              <h1 className="page-title">Notes</h1>
              <span className="page-subtitle">Markdown notes in local folders you control.</span>
            </div>
            <ProjectSwitcher />
          </div>
          <div style={{ display: "flex", gap: 28, alignItems: "flex-start" }}>
            <div className="vault-link-card">
              <span className="badge badge-accent"><Folder size={13} /> No vault linked</span>
              <h2 style={{ fontFamily: "var(--font-display)", fontSize: 25, fontWeight: 500, lineHeight: "32px" }}>
                No vault linked in {currentProject.name}
              </h2>
              <p style={{ fontSize: 15, lineHeight: "23px", maxWidth: 520 }}>
                A vault is a local folder of Markdown notes you can open in MathMate and Obsidian.
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <button type="button" className="btn btn-primary btn-lg" onClick={() => void handleChooseFolder()}>
                    <FolderOpen size={16} />
                    Link existing folder
                  </button>
                  <button type="button" className="btn btn-secondary btn-lg" onClick={() => void handleChooseFolder()}>
                    <Plus size={16} />
                    Create vault
                  </button>
                </div>
                <button type="button" className="link-muted" onClick={() => setContinuedWithoutVault(true)}>
                  Continue without notes
                </button>
              </div>
              <div className="divider" />
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12.5, color: "var(--color-ink-muted)" }}>
                  <Check size={14} style={{ color: "var(--color-accent)" }} />
                  Local folder only — not a library import and nothing is uploaded.
                </div>
                <div style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12.5, color: "var(--color-ink-muted)" }}>
                  <Check size={14} style={{ color: "var(--color-accent)" }} />
                  Reading, PDF questions and ordinary tutor threads work without a vault.
                </div>
              </div>
              <div className="muted-box" style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                <FileText size={16} style={{ color: "var(--color-ink-muted)", flexShrink: 0, marginTop: 2 }} />
                <div>
                  <div style={{ fontSize: 13, fontWeight: 500 }}>A note is a file you manage</div>
                  <div className="field-caption">It is not a tutor memory, a PDF page or a conversation. Your files stay in the folder you choose.</div>
                </div>
              </div>
            </div>

            <div className="card" style={{ width: 430, flexShrink: 0, display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ fontFamily: "var(--font-display)", fontSize: 18, fontWeight: 500 }}>Link existing folder</div>
                <span className="field-caption">{chosenFolder ? "Step 2 of 2" : "Step 1 of 2"}</span>
              </div>
              <div>
                <div className="field-label" style={{ marginBottom: 4 }}>Project</div>
                <div className="muted-box" style={{ display: "flex", alignItems: "center", gap: 8, height: 36 }}>
                  <Folder size={15} style={{ color: "var(--color-ink-muted)" }} />
                  <span style={{ fontSize: 13, fontWeight: 500 }}>{currentProject.name}</span>
                </div>
              </div>
              <div>
                <div className="field-label" style={{ marginBottom: 4 }}>Chosen folder</div>
                {chosenFolder ? (
                  <>
                    <div className="muted-box" style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 36 }}>
                      <Folder size={15} style={{ color: "var(--color-accent)", flexShrink: 0 }} />
                      <span style={{ fontSize: 13, wordBreak: "break-all" }}>{chosenFolder}</span>
                    </div>
                    <div className="field-caption" style={{ marginTop: 4 }}>Readable and writable · Markdown files in this folder become notes.</div>
                  </>
                ) : (
                  <button type="button" className="btn btn-secondary btn-block" onClick={() => void handleChooseFolder()}>
                    <FolderOpen size={15} />
                    Choose a folder…
                  </button>
                )}
              </div>
              <div className="accent-box" style={{ display: "flex", gap: 9, alignItems: "flex-start" }}>
                <Check size={15} style={{ color: "var(--color-accent)", flexShrink: 0, marginTop: 2 }} />
                <span style={{ fontSize: 12.5, lineHeight: "18px" }}>
                  MathMate will read and edit Markdown files in this folder. Nothing is copied into your library and nothing is uploaded.
                </span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!chosenFolder || linkingFolder}
                  onClick={() => void handleLinkFolder()}
                >
                  {linkingFolder ? "Linking…" : "Link this folder"}
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => void handleChooseFolder()}>
                  Choose another folder
                </button>
                {chosenFolder && (
                  <button type="button" className="link-muted" onClick={() => setChosenFolder(null)}>
                    Cancel
                  </button>
                )}
              </div>
              <p className="field-caption">
                You can link more than one vault to a project. One vault is active in Notes at a time.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page" style={{ paddingBottom: 12 }}>
      <div className="page-inner" style={{ flex: 1, minHeight: 0 }}>
        <div className="notes-header">
          <div className="notes-title-row">
            <h1 className="notes-page-title">Notes</h1>
            <span className="field-caption" style={{ fontSize: 13.5 }}>
              {currentProject.name}{activeVault ? ` · ${activeVault.name}` : " · no vault linked"}
            </span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {activeVault && (
              <div className="project-chip-wrap">
                <button type="button" className="project-chip" onClick={() => setVaultMenuOpen((v) => !v)}>
                  <Folder size={15} className="folder-icon" />
                  <span>{activeVault.name}</span>
                  <ChevronDown size={14} />
                </button>
                {vaultMenuOpen && (
                  <div className="project-menu" role="menu">
                    <div className="project-menu-label">Vaults</div>
                    {vaults.map((vault) => (
                      <button
                        key={vault.id}
                        type="button"
                        className={`project-menu-item${vault.id === activeVault.id ? " active" : ""}`}
                        onClick={() => openVault(vault.id)}
                      >
                        <Folder size={15} strokeWidth={1.6} />
                        <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis" }}>{vault.name}</span>
                        {vault.id === activeVault.id && <Check size={14} className="check" />}
                      </button>
                    ))}
                    <div className="project-menu-divider" />
                    <button
                      type="button"
                      className="project-menu-item"
                      onClick={() => {
                        setVaultMenuOpen(false);
                        navigate("/notes/vaults");
                      }}
                    >
                      <FolderOpen size={15} strokeWidth={1.6} />
                      Manage vaults…
                    </button>
                  </div>
                )}
              </div>
            )}
            <button type="button" className="icon-btn" title="Refresh notes" onClick={() => void handleRefresh()}>
              <RefreshCw size={16} />
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => (continuedWithoutVault && !activeVault ? setContinuedWithoutVault(false) : requestNewNote())}
              disabled={!activeVault}
            >
              <Plus size={15} />
              New note
            </button>
          </div>
        </div>

        {vaultError && (
          <div className="error-box" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
            <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5 }}>
              <AlertTriangle size={15} style={{ color: "var(--color-red)" }} />
              Notes are unavailable right now: {vaultError}. Reading, your draft and files on disk are unchanged.
            </span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => void handleRefresh()}>
              <RefreshCw size={13} />
              Retry connection
            </button>
          </div>
        )}

        {!activeVault ? (
          <div className="notes-empty" style={{ flex: 1 }}>
            <span className="circle"><FileText size={20} /></span>
            <div style={{ fontFamily: "var(--font-display)", fontSize: 20, fontWeight: 500 }}>Notes works without a vault</div>
            <p className="field-caption" style={{ maxWidth: 380 }}>
              You can keep reading and asking questions. Link a vault whenever you want Markdown notes.
            </p>
            <button type="button" className="btn btn-secondary" onClick={() => setContinuedWithoutVault(false)}>
              <FolderOpen size={15} />
              Link a vault
            </button>
          </div>
        ) : (
          <div className="notes-shell" style={{ minHeight: 0 }}>
            <aside className="notes-tree">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 6px 6px" }}>
                <span className="field-label">Folders</span>
                <Plus size={14} style={{ color: "var(--color-ink-muted)" }} />
              </div>
              <div style={{ flex: 1, overflow: "auto", display: "flex", flexDirection: "column", gap: 2 }}>
                {grouped.map(({ folder, notes: folderNotes }) => {
                  const expanded = expandedFolders.has(folder) || folder === "";
                  const label = folder || "";
                  return (
                    <div key={folder || "__root"}>
                      {folder && (
                        <button
                          type="button"
                          className="tree-row"
                          onClick={() =>
                            setExpandedFolders((prev) => {
                              const next = new Set(prev);
                              if (next.has(folder)) next.delete(folder);
                              else next.add(folder);
                              return next;
                            })
                          }
                        >
                          {expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                          <span className="label">{label}</span>
                          <span className="count">{folderNotes.length}</span>
                        </button>
                      )}
                      {expanded &&
                        folderNotes.map((note) => (
                          <button
                            key={note.path}
                            type="button"
                            className={`tree-row${selectedNote?.path === note.path ? " active" : ""}`}
                            style={{ paddingLeft: folder ? 26 : 6 }}
                            onClick={() => void selectNote(note)}
                          >
                            <FileText size={13} />
                            <span className="label">{note.path.split("/").pop()}</span>
                          </button>
                        ))}
                    </div>
                  );
                })}
                {notes.length === 0 && (
                  <span className="field-caption" style={{ padding: "6px" }}>No notes yet</span>
                )}
              </div>
              <div className="divider" style={{ margin: "8px 0" }} />
              <div style={{ padding: "0 6px" }}>
                <div className="field-caption" style={{ fontSize: 11 }}>Vault folder</div>
                <div className="field-caption" style={{ fontSize: 11, wordBreak: "break-all" }}>{vaultPath}</div>
              </div>
            </aside>

            <section className="notes-list-pane">
              <div className="search-box">
                <Search size={15} />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search title, path, or body"
                  aria-label="Search notes"
                />
                {query && (
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 22, height: 22 }}
                    onClick={() => {
                      setQuery("");
                      clearSearch();
                    }}
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", padding: "0 4px", fontSize: 12, color: "var(--color-ink-muted)" }}>
                <span>{listedNotes.length} note{listedNotes.length === 1 ? "" : "s"} · current vault</span>
                <span>{query.trim() ? "Search" : "All notes"}</span>
              </div>
              <div style={{ flex: 1, minHeight: 0, overflow: "auto", display: "flex", flexDirection: "column", gap: 4 }}>
                {listedNotes.length === 0 ? (
                  <div className="notes-empty">
                    <span className="circle"><Search size={19} /></span>
                    <div style={{ fontSize: 14, fontWeight: 500 }}>
                      {notes.length === 0
                        ? "This vault is empty"
                        : `No notes match “${query.trim()}”`}
                    </div>
                    <p className="field-caption">
                      {notes.length === 0
                        ? "Create a note here, or add .md files to this folder in Obsidian."
                        : "Try a shorter term, or clear the search to browse all notes in this vault."}
                    </p>
                    {notes.length === 0 ? (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => requestNewNote()}>
                        <Plus size={13} />
                        New note
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setQuery("");
                          clearSearch();
                        }}
                      >
                        Clear search
                      </button>
                    )}
                  </div>
                ) : (
                  listedNotes.map((result) => (
                    <button
                      key={result.path}
                      type="button"
                      className={`result-row${selectedNote?.path === result.path ? " active" : ""}`}
                      onClick={() => {
                        const entry = notes.find((n) => n.path === result.path) ?? { path: result.path, title: result.title };
                        void selectNote(entry);
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                        <span className="result-title">{result.title}</span>
                        <span className="field-caption" style={{ fontSize: 11 }}>{formatRelativeTime()}</span>
                      </div>
                      <span className="result-path">{result.path}</span>
                      {"snippet" in result && result.snippet ? (
                        <span className="result-snippet">{result.snippet}</span>
                      ) : null}
                    </button>
                  ))
                )}
              </div>
            </section>

            <section className="notes-preview-pane">
              {noteError && (
                <div className="error-box" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <AlertTriangle size={14} style={{ color: "var(--color-red)" }} />
                  <span style={{ fontSize: 12 }}>{noteError}</span>
                </div>
              )}
              {noteLoading ? (
                <div className="notes-empty" style={{ flex: 1 }}>
                  <span className="field-caption">Loading note…</span>
                </div>
              ) : !selectedNote ? (
                <div className="notes-empty" style={{ flex: 1 }}>
                  <span className="circle"><FileText size={20} /></span>
                  <div style={{ fontFamily: "var(--font-display)", fontSize: 20, fontWeight: 500 }}>Nothing selected</div>
                  <p className="field-caption" style={{ maxWidth: 360 }}>
                    Notes you create or add to this folder will appear here. Your other vaults and notes are unchanged.
                  </p>
                </div>
              ) : editMode ? (
                <>
                  <div className="note-preview-head">
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <Edit3 size={14} style={{ color: "var(--color-ink-muted)" }} />
                      <span className="note-meta">{selectedNote.path}</span>
                      {draftDirty && (
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: 500, color: "var(--color-red)" }}>
                          <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--color-red)" }} />
                          Unsaved changes
                        </span>
                      )}
                    </div>
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <button type="button" className="btn btn-secondary" onClick={handleCancelEdit} disabled={saving}>
                        Cancel
                      </button>
                      <button type="button" className="btn btn-primary" onClick={() => void saveDraft()} disabled={saving}>
                        <Check size={15} />
                        {saving ? "Saving…" : "Save"}
                      </button>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                    <span className="badge">Markdown source · UTF-8</span>
                    <span className="field-caption">Draft kept in this window until save or cancel</span>
                  </div>
                  {saveError && (
                    <div className="error-box" style={{ display: "flex", gap: 10, alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap" }}>
                      <div style={{ display: "flex", gap: 9, alignItems: "flex-start" }}>
                        <AlertTriangle size={15} style={{ color: "var(--color-red)", flexShrink: 0, marginTop: 2 }} />
                        <div>
                          <div style={{ color: "var(--color-red)", fontSize: 13, fontWeight: 500 }}>
                            Couldn’t save {selectedNote.path}
                          </div>
                          <div style={{ fontSize: 12.5, lineHeight: "18px" }}>
                            {saveError} Nothing was written to disk; your draft is still in the editor.
                          </div>
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => void saveDraft()} disabled={saving}>
                          <RefreshCw size={13} />
                          Retry save
                        </button>
                        <button type="button" className="link" onClick={() => void Files.openPath(vaultPath, currentProject.id, false).catch(() => {})}>
                          Reveal folder
                        </button>
                      </div>
                    </div>
                  )}
                  <textarea
                    className="textarea"
                    style={{ flex: 1, minHeight: 320, fontFamily: "var(--font-ui)", fontSize: 13.5, lineHeight: "22px", background: "var(--color-surface-muted)" }}
                    value={editContent}
                    onChange={(e) => {
                      setEditContent(e.target.value);
                      setDraftDirty(true);
                    }}
                    spellCheck={false}
                  />
                </>
              ) : (
                <>
                  <div className="note-preview-head">
                    <div style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--color-ink-muted)", fontSize: 12 }}>
                      <FileText size={14} />
                      <span>{selectedNote.path}</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={handleStartEdit}>
                        <Edit3 size={13} />
                        Edit
                      </button>
                      <button type="button" className="icon-btn" title="Open externally" onClick={() => void handleOpenExternal({ path: selectedNote.path, title: selectedNote.title })}>
                        <ExternalLink size={15} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        title="Delete note"
                        onClick={() => setDeleteTarget({ path: selectedNote.path, title: selectedNote.title })}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                  <div className="note-article">
                    <h2 className="note-article-title">{selectedNote.title}</h2>
                    <div className="note-meta">{selectedNote.path} · Markdown</div>
                    <div className="divider" />
                    <div
                      className="note-article-body"
                      onClick={handleArticleClick}
                      dangerouslySetInnerHTML={{
                        __html: sanitize(
                          renderMarkdown(
                            (() => {
                              const lines = selectedNote.body.split("\n");
                              const first = lines[0]?.replace(/^#\s+/, "").trim().toLowerCase();
                              return first === selectedNote.title.trim().toLowerCase()
                                ? lines.slice(1).join("\n").replace(/^\s+/, "")
                                : selectedNote.body;
                            })(),
                          ),
                        ),
                      }}
                    />
                  </div>
                  {(backlinks?.backlinks.length ?? 0) > 0 || (backlinks?.forward_links.length ?? 0) > 0 ? (
                    <>
                      <div className="divider" />
                      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                        <div className="field-caption" style={{ fontWeight: 500 }}>Backlinks</div>
                        {(backlinks?.backlinks ?? []).map((bl) => (
                          <button
                            key={bl.path}
                            type="button"
                            className="link"
                            style={{ fontSize: 12.5 }}
                            onClick={() => void openNoteByPath(bl.path)}
                          >
                            {bl.path}
                          </button>
                        ))}
                        {(backlinks?.forward_links ?? []).map((fl) => (
                          <span key={fl.path} className="field-caption" style={{ fontSize: 12 }}>
                            Links to {fl.path}{fl.exists ? "" : " (not created yet)"}
                          </span>
                        ))}
                      </div>
                    </>
                  ) : null}
                </>
              )}
            </section>
          </div>
        )}
      </div>

      {deleteTarget && (
        <div className="modal-overlay" style={{ position: "fixed" }} onMouseDown={(e) => { if (e.target === e.currentTarget) setDeleteTarget(null); }}>
          <div className="modal-card" style={{ width: 520 }}>
            <div className="modal-icon danger"><Trash2 size={19} /></div>
            <div className="modal-title">Delete this note?</div>
            <div style={{ fontSize: 14, fontWeight: 500 }}>Delete {deleteTarget.path}?</div>
            <div className="muted-box" style={{ fontSize: 12.5, wordBreak: "break-all" }}>
              {vaultPath.replace(/\/$/, "")}/{deleteTarget.path}
            </div>
            <p style={{ fontSize: 13, lineHeight: "19px" }}>
              This removes the file from disk and cannot be undone. Wiki links to it will show as unresolved.
            </p>
            <div className="accent-box" style={{ fontSize: 12, lineHeight: "17px" }}>
              Unlinking the vault is different — unlink keeps files on disk. This action deletes the note itself.
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setDeleteTarget(null)}>Cancel</button>
              <button type="button" className="btn btn-danger" onClick={() => void handleDeleteNote()}>
                <Trash2 size={14} />
                Delete note
              </button>
            </div>
          </div>
        </div>
      )}

      {guardAction && (
        <div className="modal-overlay" style={{ position: "fixed" }}>
          <div className="modal-card" style={{ width: 540 }}>
            <div className="modal-icon"><Edit3 size={19} /></div>
            <div className="modal-title">Save changes before switching?</div>
            <p style={{ fontSize: 13.5, lineHeight: "20px" }}>
              You have unsaved changes in {selectedNote?.path}. Switching will replace this draft.
            </p>
            <div className="muted-box" style={{ fontSize: 12.5 }}>
              Unsaved draft · {selectedNote?.path}
            </div>
            <p className="field-caption">
              The same guard appears when switching notes, vaults or projects. Nothing changes until you choose.
            </p>
            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setGuardAction(null)}>Keep editing</button>
              <button type="button" className="btn btn-danger" onClick={() => void runGuardedAction(guardAction)}>Discard changes</button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={async () => {
                  const ok = await saveDraft();
                  if (ok) await runGuardedAction(guardAction);
                }}
              >
                Save and switch
              </button>
            </div>
          </div>
        </div>
      )}

      {newNoteOpen && (
        <div className="modal-overlay" style={{ position: "fixed" }} onMouseDown={(e) => { if (e.target === e.currentTarget) setNewNoteOpen(false); }}>
          <div className="modal-card" style={{ width: 420 }}>
            <div className="modal-title">New note</div>
            <p className="field-caption">Creates a Markdown note in {activeVault?.name ?? "this vault"}.</p>
            <input
              className="input"
              autoFocus
              placeholder="Note title"
              value={newNoteTitle}
              onChange={(e) => setNewNoteTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void handleCreateNote();
                if (e.key === "Escape") setNewNoteOpen(false);
              }}
            />
            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setNewNoteOpen(false)}>Cancel</button>
              <button type="button" className="btn btn-primary" disabled={!newNoteTitle.trim()} onClick={() => void handleCreateNote()}>
                <FilePlus2 size={14} />
                Create note
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
