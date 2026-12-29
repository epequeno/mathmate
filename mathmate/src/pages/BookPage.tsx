import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  BookOpen,
  FileText,
  Folder,
  MessageSquare,
  Plus,
  RefreshCw,
  X,
} from "lucide-react";
import { useProjectStore } from "../stores/projectStore";
import { useChatStore } from "../stores/chatStore";
import { useVaultStore } from "../stores/vaultStore";
import {
  Textbook,
  getBookStreamInfo,
  projectTextbookStreamUrl,
  textbookPathRevision,
  type BookStreamInfo,
} from "../lib/api/textbook";
import { SynapseBackend } from "../lib/vault";
import PdfViewer, { type ReaderPanel } from "../components/PdfViewer";
import { ThreadComposer, ThreadMessageList } from "../components/Thread";
import { bookTitleFromPath } from "../lib/format";

let streamInfoPromise: Promise<BookStreamInfo> | null = null;

function getOrFetchStreamInfo(): Promise<BookStreamInfo> {
  if (!streamInfoPromise) {
    streamInfoPromise = getBookStreamInfo().catch((err) => {
      streamInfoPromise = null;
      throw err;
    });
  }
  return streamInfoPromise;
}

export default function BookPage() {
  const navigate = useNavigate();
  const currentProject = useProjectStore((s) => s.currentProject);
  const attachImage = useChatStore((s) => s.attachImage);
  const startSynapse = useProjectStore((s) => s.startSynapse);
  const checkSynapseStatus = useProjectStore((s) => s.checkSynapseStatus);
  const currentSession = useChatStore((s) => s.currentSession);
  const newSession = useChatStore((s) => s.newSession);

  const vaultNotes = useVaultStore((s) => s.notes);
  const vaultSelected = useVaultStore((s) => s.selectedNote);
  const vaultError = useVaultStore((s) => s.error);
  const loadNotes = useVaultStore((s) => s.loadNotes);
  const readNote = useVaultStore((s) => s.readNote);
  const createNote = useVaultStore((s) => s.createNote);
  const clearSearch = useVaultStore((s) => s.clearSearch);

  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [textbookId, setTextbookId] = useState<string | null>(null);
  const [activePanel, setActivePanel] = useState<ReaderPanel>(null);
  const [pageState, setPageState] = useState({ page: 1, total: 0 });
  const [noteBusy, setNoteBusy] = useState(false);

  const projectId = currentProject?.id;
  const textbookPath = currentProject?.textbook_path;
  const bookTitle = textbookPath ? bookTitleFromPath(textbookPath) : "Untitled book";

  const activeVault = useMemo(() => {
    if (!currentProject) return null;
    return (
      currentProject.vaults.find((v) => v.id === currentProject.active_vault_id) ??
      currentProject.vaults[0] ??
      null
    );
  }, [currentProject]);

  useEffect(() => {
    if (!textbookPath) {
      setPdfUrl(null);
      setError(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    const pid = currentProject!.id;
    (async () => {
      try {
        const info = await getOrFetchStreamInfo();
        if (cancelled) return;
        const revision = textbookPathRevision(textbookPath);
        setPdfUrl(projectTextbookStreamUrl(info, pid, revision));
        setLoading(false);
        Textbook.deriveId(textbookPath)
          .then((id) => {
            if (!cancelled) setTextbookId(id);
          })
          .catch(() => {});
      } catch (err) {
        if (cancelled) return;
        setError(typeof err === "string" ? err : "Failed to connect to book stream server");
        setPdfUrl(null);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [projectId, textbookPath, currentProject?.id]);

  // Ensure the vault backend is available when Notes opens.
  useEffect(() => {
    if (!activeVault || activePanel !== "Notes") return;
    if (!useVaultStore.getState().backend) {
      useVaultStore.getState().setBackend(new SynapseBackend());
    }
    void checkSynapseStatus()
      .then(async () => {
        if (!useProjectStore.getState().synapseStatus.running) {
          await startSynapse().catch(() => {});
        }
        await loadNotes();
      })
      .catch(() => {});
    void clearSearch();
  }, [activeVault, activePanel, loadNotes, clearSearch, checkSynapseStatus, startSynapse]);

  const handleCapture = useCallback(
    (base64: string, mime: string) => {
      try {
        attachImage(base64, mime);
        setActivePanel("Tutor");
      } catch (err) {
        console.error("[reader] failed to attach screenshot:", err);
      }
    },
    [attachImage],
  );

  const handleOpenNote = useCallback(
    async (path: string) => {
      try {
        await readNote(path);
      } catch (err) {
        console.error("[reader] failed to read note:", err);
      }
    },
    [readNote],
  );

  const handleCreateNoteFromPage = useCallback(async () => {
    if (!activeVault || noteBusy) return;
    setNoteBusy(true);
    try {
      await createNote(
        `Reading notes — p. ${pageState.page}`,
        `# Reading notes — p. ${pageState.page}\n\nFrom **${bookTitle}**, p. ${pageState.page}.\n\n`,
      );
      await loadNotes();
    } finally {
      setNoteBusy(false);
    }
  }, [activeVault, noteBusy, createNote, pageState.page, bookTitle, loadNotes]);

  const handleQuote = useCallback(
    (text: string, pageNumber: number) => {
      const quoted = text
        .split(/\r?\n/)
        .map((line) => `> ${line}`)
        .join("\n");
      const source = currentProject?.name ?? "Textbook";
      const block = `${quoted}\n> — ${source}, p. ${pageNumber}`;
      const current = useChatStore.getState().inputText;
      useChatStore.getState().setInputText(current ? `${current}\n\n${block}` : block);
      navigate("/chat");
    },
    [currentProject?.name, navigate],
  );

  const notesRail = (
    <>
      <div className="rail-header">
        <span className="rail-title">Notes</span>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {activeVault && (
            <button
              type="button"
              className="badge"
              style={{ cursor: "pointer" }}
              onClick={() => navigate("/notes")}
              title="Open Notes"
            >
              <Folder size={12} />
              {activeVault.name}
            </button>
          )}
          <button type="button" className="icon-btn" onClick={() => setActivePanel(null)} title="Close panel">
            <X size={15} />
          </button>
        </div>
      </div>
      <div className="rail-identity">
        <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--color-accent)" }} />
        About p. {pageState.page} · {bookTitle}
      </div>
      <div className="rail-body">
        {!activeVault ? (
          <>
            <div className="muted-box" style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-start" }}>
              <div style={{ fontSize: 13.5, fontWeight: 500 }}>No vault linked in {currentProject?.name}</div>
              <p className="field-caption">
                Link a local folder of Markdown notes to see related notes beside the page.
                Reading and tutoring work without a vault.
              </p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate("/notes")}>
                  <Folder size={13} /> Open Notes
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate("/notes/vaults")}>
                  Manage vaults
                </button>
              </div>
            </div>
            <p className="field-caption">Notes are local files you own; nothing is uploaded.</p>
          </>
        ) : (
          <>
            {vaultError && (
              <div className="error-box" style={{ fontSize: 12 }}>
                Notes are unavailable right now: {vaultError}. Reading is unaffected.
              </div>
            )}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <span className="field-label">Related notes</span>
              <span className="field-caption" style={{ fontSize: 11 }}>Browsing only · not sent</span>
            </div>
            {vaultNotes.length === 0 ? (
              <div className="notes-empty" style={{ padding: "28px 12px" }}>
                <span className="circle"><FileText size={18} /></span>
                <div style={{ fontSize: 13.5, fontWeight: 500 }}>This vault is empty</div>
                <p className="field-caption">Create a note from this page, or open Notes to add one.</p>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => void handleCreateNoteFromPage()} disabled={noteBusy}>
                  <Plus size={13} /> {noteBusy ? "Creating…" : `Note for p. ${pageState.page}`}
                </button>
              </div>
            ) : (
              <>
                {vaultNotes.slice(0, 6).map((note) => (
                  <button
                    key={note.path}
                    type="button"
                    className={`result-row${vaultSelected?.path === note.path ? " active" : ""}`}
                    style={{ border: "1px solid var(--color-border)", background: "var(--color-surface-strong)" }}
                    onClick={() => void handleOpenNote(note.path)}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                      <span className="result-title">{note.title}</span>
                      <FileText size={13} style={{ color: "var(--color-ink-muted)" }} />
                    </div>
                    <span className="result-path">{note.path}</span>
                    {vaultSelected?.path === note.path && vaultSelected.body && (
                      <span className="result-snippet">{vaultSelected.body.replace(/[#>*_`]/g, "").slice(0, 160)}</span>
                    )}
                  </button>
                ))}
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate("/notes")}>
                    <FileText size={13} /> Open in Notes
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => void handleCreateNoteFromPage()} disabled={noteBusy}>
                    <Plus size={13} /> {noteBusy ? "Creating…" : "New note from page"}
                  </button>
                </div>
                <div className="muted-box" style={{ fontSize: 12, lineHeight: "17px" }}>
                  <strong>Kept when switching panels:</strong> page {pageState.page}, selection, tutor draft and the open thread.
                </div>
              </>
            )}
          </>
        )}
      </div>
      <div className="rail-notice">
        <CheckMark />
        Notes stay local while you browse. Only excerpts you attach are sent with a tutor message.
      </div>
    </>
  );

  const threadTitle = currentSession?.header.title ?? "New thread";
  const tutorRail = (
    <>
      <div className="rail-header">
        <span className="rail-title">Tutor</span>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button
            type="button"
            className="link-muted"
            style={{ fontSize: 12 }}
            onClick={() => void newSession(currentProject?.id)}
          >
            New thread
          </button>
          <button type="button" className="icon-btn" onClick={() => setActivePanel(null)} title="Close panel">
            <X size={15} />
          </button>
        </div>
      </div>
      <div className="rail-identity">
        <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--color-accent)" }} />
        {bookTitle} · p. {pageState.page} · {threadTitle}
      </div>
      <div className="rail-body" style={{ gap: 10 }}>
        <div className="message-row assistant" style={{ display: "block" }}>
          <div className="accent-box" style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}>
            <MessageSquare size={14} style={{ color: "var(--color-accent)" }} />
            <span style={{ flex: 1 }}>Reading context · p. {pageState.page}</span>
            <span className="field-caption" style={{ fontSize: 11 }}>Selected page</span>
          </div>
        </div>
        <ThreadMessageList compact />
      </div>
      <div className="rail-footer">
        <ThreadComposer compact placeholder={`Ask about p. ${pageState.page}…`} />
      </div>
    </>
  );

  if (!textbookPath) {
    return (
      <div className="reader-root">
        <div className="reader-topbar">
          <div className="reader-left">
            <button type="button" className="icon-btn" onClick={() => navigate("/desk")} title="Back to Desk">
              ←
            </button>
            <span className="reader-title">No textbook set</span>
          </div>
        </div>
        <div className="notes-empty" style={{ flex: 1 }}>
          <span className="hero-icon"><BookOpen size={26} /></span>
          <div style={{ fontFamily: "var(--font-display)", fontSize: 24, fontWeight: 500 }}>
            No book in {currentProject?.name ?? "this project"} yet
          </div>
          <p className="field-caption" style={{ maxWidth: 380 }}>
            Add a local PDF or pick a free open textbook from the library. Reading works without an API key.
          </p>
          <div style={{ display: "flex", gap: 10 }}>
            <button type="button" className="btn btn-primary" onClick={() => navigate("/library")}>Open Library</button>
            <button type="button" className="btn btn-secondary" onClick={() => navigate("/textbooks")}>Browse open textbooks</button>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="reader-root">
        <div className="notes-empty" style={{ flex: 1 }}>
          <span className="field-caption">Loading PDF…</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="reader-root">
        <div className="reader-topbar">
          <div className="reader-left">
            <button type="button" className="icon-btn" onClick={() => navigate("/desk")} title="Back to Desk">←</button>
            <span className="reader-title">{bookTitle}</span>
          </div>
        </div>
        <div className="notes-empty" style={{ flex: 1 }}>
          <span className="circle" style={{ background: "var(--color-error-soft)", color: "var(--color-red)" }}>
            <AlertTriangle size={19} />
          </span>
          <div style={{ fontFamily: "var(--font-display)", fontSize: 22, fontWeight: 500 }}>Could not load textbook</div>
          <p className="field-caption" style={{ maxWidth: 420 }}>{error}</p>
          <div className="field-caption" style={{ fontSize: 11.5, wordBreak: "break-all" }}>{textbookPath}</div>
          <div style={{ display: "flex", gap: 10 }}>
            <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
              <RefreshCw size={14} /> Retry
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => navigate("/library")}>
              Open Library
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <PdfViewer
      pdfUrl={pdfUrl}
      projectId={projectId}
      textbookId={textbookId ?? undefined}
      textbookTitle={bookTitle}
      projectName={currentProject?.name}
      onCapture={handleCapture}
      onError={(msg) => {
        if (msg) setError(msg);
      }}
      onBack={() => navigate("/desk")}
      activePanel={activePanel}
      onPanelChange={setActivePanel}
      notesRail={notesRail}
      tutorRail={tutorRail}
      onPageChange={(page, total) => setPageState({ page, total })}
      onQuote={handleQuote}
    />
  );
}

function CheckMark() {
  return <span style={{ color: "var(--color-accent)", fontWeight: 600 }}>✓</span>;
}
