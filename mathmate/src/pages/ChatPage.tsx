import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Bookmark, Check, ChevronDown, Copy } from "lucide-react";
import { useChatStore } from "../stores/chatStore";
import { useProjectStore } from "../stores/projectStore";
import { useConfigStore } from "../stores/configStore";
import { useVaultStore } from "../stores/vaultStore";
import { AnswerActions, ThreadComposer, ThreadEmpty, ThreadMessageList } from "../components/Thread";
import { bookTitleFromPath, formatRelativeTime } from "../lib/format";
import { SynapseBackend } from "../lib/vault";

export default function ChatPage() {
  const navigate = useNavigate();
  const { sessionId } = useParams<{ sessionId: string }>();
  const currentSession = useChatStore((s) => s.currentSession);
  const openSession = useChatStore((s) => s.openSession);
  const newSession = useChatStore((s) => s.newSession);
  const currentProject = useProjectStore((s) => s.currentProject);
  const bookPositions = useConfigStore((s) => s.appConfig?.ui?.book_positions);
  const createNote = useVaultStore((s) => s.createNote);
  const loadNotes = useVaultStore((s) => s.loadNotes);
  const [savedTo, setSavedTo] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (sessionId && currentSession?.header.id !== sessionId) {
      void openSession(sessionId);
    }
  }, [sessionId, currentSession?.header.id, openSession]);

  const bookTitle = currentProject?.textbook_path ? bookTitleFromPath(currentProject.textbook_path) : null;
  const page = currentProject ? bookPositions?.[currentProject.id]?.page ?? 1 : 1;

  const activeVault = useMemo(() => {
    if (!currentProject) return null;
    return currentProject.vaults.find((v) => v.id === currentProject.active_vault_id) ?? currentProject.vaults[0] ?? null;
  }, [currentProject]);

  const lastAssistant = useMemo(() => {
    const messages = currentSession?.messages ?? [];
    for (let i = messages.length - 1; i >= 0; i--) {
      const message = messages[i];
      if (message.role === "assistant" && message.content.some((p) => p.type === "text" && p.text?.trim())) {
        return message;
      }
    }
    return null;
  }, [currentSession?.messages]);

  const handleSaveAnswer = useCallback(async () => {
    if (!lastAssistant || !activeVault || !currentSession || saving) return;
    const text = lastAssistant.content.filter((p) => p.type === "text").map((p) => p.text ?? "").join("\n");
    if (!text.trim()) return;
    setSaving(true);
    try {
      if (!useVaultStore.getState().backend) {
        useVaultStore.getState().setBackend(new SynapseBackend());
      }
      const title = `Answer — ${currentSession.header.title}`.slice(0, 80);
      const content = `# ${title}\n\n${bookTitle ? `From **${bookTitle}**, p. ${page}.\n\n` : ""}${text}\n`;
      await createNote(title, content);
      await loadNotes();
      setSavedTo(`${activeVault.name} · ${title}`);
      window.setTimeout(() => setSavedTo(null), 4000);
    } finally {
      setSaving(false);
    }
  }, [lastAssistant, activeVault, currentSession, saving, bookTitle, page, createNote, loadNotes]);

  return (
    <div className="thread-page">
      <div className="thread-topbar">
        <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
          <button
            type="button"
            className="btn btn-ghost"
            style={{ color: "var(--color-ink)", paddingInline: 6 }}
            onClick={() => navigate(bookTitle ? "/book" : "/desk")}
          >
            <ArrowLeft size={15} />
            {bookTitle ? "Back to reading" : "Back to Desk"}
          </button>
          <span style={{ width: 1, height: 18, background: "var(--color-border)" }} />
          <span style={{ fontSize: 13, color: "var(--color-ink-muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {bookTitle ? `${bookTitle} · p. ${page}` : currentProject?.name ?? "Standalone question"}
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <button type="button" className="link-muted" onClick={() => navigate("/threads")}>
            Threads <ChevronDown size={13} />
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void newSession(currentProject?.id)}>
            New thread
          </button>
        </div>
      </div>

      <div className="thread-body">
        <div className="context-strip">
          <span style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 500 }}>
            <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--color-accent)" }} />
            {bookTitle ? `${bookTitle} · p. ${page}` : `${currentProject?.name ?? "MathMate"} · standalone question`}
          </span>
          <span style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--color-ink-muted)" }}>
            {currentSession ? `Thread · ${currentSession.messages.length} messages · ${formatRelativeTime(currentSession.header.updated_at)}` : "No thread yet"}
          </span>
        </div>

        {currentSession ? (
          <div style={{ display: "flex", width: "100%", justifyContent: "space-between", gap: 16, alignItems: "flex-start" }}>
            <div style={{ minWidth: 0 }}>
              <h1 className="thread-title">{currentSession.header.title || "Untitled thread"}</h1>
              <div className="thread-meta" style={{ paddingTop: 2 }}>
                Tutor thread · {currentSession.header.model || "default model"} · {currentSession.messages.length} messages
              </div>
            </div>
            <button type="button" className="link" onClick={() => navigate(bookTitle ? "/book" : "/desk")}>
              {bookTitle ? `Back to p. ${page} →` : "Back to Desk →"}
            </button>
          </div>
        ) : null}

        {!currentSession || currentSession.messages.length === 0 ? (
          <ThreadEmpty onPrompt={() => void newSession(currentProject?.id)} />
        ) : (
          <div className="thread-messages">
            <ThreadMessageList />
          </div>
        )}

        {lastAssistant && currentSession && currentSession.messages.length > 0 && (
          <div className="answer-actions">
            <AnswerActions message={lastAssistant} />
            {activeVault && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => void handleSaveAnswer()} disabled={saving}>
                {savedTo ? <Check size={13} /> : <Bookmark size={13} />}
                {savedTo ? "Saved to vault" : saving ? "Saving…" : "Save to vault"}
              </button>
            )}
            {savedTo && <span className="field-caption" style={{ fontSize: 11.5 }}>Saved to {savedTo}. Reasoning trace is not included.</span>}
          </div>
        )}

        <div style={{ marginTop: "auto", paddingTop: 4 }}>
          <ThreadComposer />
        </div>
      </div>
    </div>
  );
}
