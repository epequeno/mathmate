import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Eye, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useMemoryStore } from "../stores/memoryStore";
import { useChatStore } from "../stores/chatStore";
import { useProjectStore } from "../stores/projectStore";
import { useConfigStore } from "../stores/configStore";
import type { MemoryItem } from "../lib/types";
import ProjectSwitcher from "../components/ProjectSwitcher";
import { estimateTokens, formatRelativeTime } from "../lib/format";

function parsePrice(value?: string): number {
  if (!value) return 0;
  const match = value.replace(/,/g, "").match(/([0-9]*\.?[0-9]+)/);
  if (!match) return 0;
  return Number(match[1]);
}

export default function MemoriesPage() {
  const navigate = useNavigate();
  const currentProject = useProjectStore((s) => s.currentProject);
  const memories = useMemoryStore((s) => s.memories);
  const loading = useMemoryStore((s) => s.loading);
  const queryMemories = useMemoryStore((s) => s.queryMemories);
  const storeMemory = useMemoryStore((s) => s.storeMemory);
  const forgetMemory = useMemoryStore((s) => s.forgetMemory);

  const currentSession = useChatStore((s) => s.currentSession);
  const sessionList = useChatStore((s) => s.sessionList);
  const loadSessions = useChatStore((s) => s.loadSessions);
  const model = useChatStore((s) => s.model);
  const modelCatalog = useConfigStore((s) => s.modelCatalog);
  const loadCachedModelCatalog = useConfigStore((s) => s.loadCachedModelCatalog);

  const [addOpen, setAddOpen] = useState(false);
  const [newMemory, setNewMemory] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void queryMemories("", 50);
    void loadSessions();
    void loadCachedModelCatalog();
  }, [queryMemories, loadSessions, loadCachedModelCatalog]);

  const projectSessions = useMemo(
    () => sessionList.filter((s) => !currentProject || !s.project_id || s.project_id === currentProject.id),
    [sessionList, currentProject],
  );

  const sessionTokens = useMemo(() => {
    const text = (currentSession?.messages ?? [])
      .map((m) => m.content.filter((p) => p.type === "text").map((p) => p.text ?? "").join(" "))
      .join(" ");
    return estimateTokens(text);
  }, [currentSession?.messages]);

  const modelId = currentSession?.header.model || model || "";
  const catalogEntry = modelCatalog?.models.find((m) => m.id === modelId);
  const contextLength = catalogEntry?.context_length ?? 128_000;
  const contextPercent = contextLength > 0 ? Math.min(100, Math.round((sessionTokens / contextLength) * 1000) / 10) : 0;
  const promptPrice = parsePrice(catalogEntry?.pricing?.prompt);
  const completionPrice = parsePrice(catalogEntry?.pricing?.completion);
  const estimatedCost = (sessionTokens / 1_000_000) * ((promptPrice + completionPrice) / 2);

  const handleForget = useCallback(
    async (memory: MemoryItem) => {
      if (!window.confirm("Forget this memory? This cannot be undone.")) return;
      await forgetMemory(memory.id);
    },
    [forgetMemory],
  );

  const handleAdd = useCallback(async () => {
    const content = newMemory.trim();
    if (!content || saving) return;
    setSaving(true);
    try {
      await storeMemory({
        id: crypto.randomUUID(),
        source_type: "manual",
        unit_type: "note",
        content,
        score: 1,
        created_at: new Date().toISOString(),
        tags: ["manual"],
      });
      setNewMemory("");
      setAddOpen(false);
      await queryMemories("", 50);
    } finally {
      setSaving(false);
    }
  }, [newMemory, saving, storeMemory, queryMemories]);

  return (
    <div className="page">
      <div className="page-inner">
        <div className="page-header">
          <div className="page-title-line">
            <h1 className="page-title">Memories and context</h1>
            <span className="page-subtitle">What MathMate remembers, sends and has used in this project.</span>
          </div>
          <div className="page-actions">
            <span className="field-caption">Also in thread menu · Context</span>
            <ProjectSwitcher />
          </div>
        </div>

        <div className="memories-layout">
          <div className="memories-main">
            <div className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <h2 style={{ fontFamily: "var(--font-display)", fontSize: 18, fontWeight: 500 }}>Saved memories</h2>
                <span className="field-caption">Separate from notes and PDFs</span>
              </div>
              <p className="field-caption">
                Memories help the tutor adjust explanations. They are stored on this device and can be forgotten individually.
              </p>
              {loading ? (
                <span className="field-caption">Loading memories…</span>
              ) : memories.length === 0 ? (
                <div className="notes-empty" style={{ padding: "20px 10px" }}>
                  <span className="circle"><Eye size={18} /></span>
                  <div style={{ fontSize: 13.5, fontWeight: 500 }}>No saved memories yet</div>
                  <p className="field-caption">Memories appear here when the tutor records a durable study preference.</p>
                </div>
              ) : (
                memories.map((memory) => (
                  <div key={memory.id} className="memory-row">
                    <div style={{ display: "flex", gap: 9, alignItems: "flex-start", flex: 1, minWidth: 0 }}>
                      <Check size={14} style={{ color: "var(--color-accent)", flexShrink: 0, marginTop: 3 }} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 13.5, fontWeight: 500, lineHeight: "19px" }}>{memory.content}</div>
                        <div className="field-caption" style={{ fontSize: 11.5 }}>
                          Source: {memory.source_type}{memory.tags.length ? ` · ${memory.tags.join(", ")}` : ""} · added {formatRelativeTime(memory.created_at)}
                        </div>
                      </div>
                    </div>
                    <button type="button" className="link" style={{ color: "var(--color-red)", fontSize: 12 }} onClick={() => void handleForget(memory)}>
                      <Trash2 size={12} /> Forget
                    </button>
                  </div>
                ))
              )}
              <div style={{ display: "flex", alignItems: "center", gap: 10, paddingTop: 4, flexWrap: "wrap" }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAddOpen((v) => !v)}>
                  <Plus size={13} /> Add memory
                </button>
                <span className="field-caption" style={{ fontSize: 11.5 }}>
                  Memory limits and safety are under Settings → Tutor → Advanced.
                </span>
              </div>
              {addOpen && (
                <div className="muted-box" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <textarea
                    className="textarea"
                    rows={2}
                    placeholder="e.g. Prefers worked examples before abstract definitions"
                    value={newMemory}
                    onChange={(e) => setNewMemory(e.target.value)}
                  />
                  <div style={{ display: "flex", gap: 8 }}>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => void handleAdd()} disabled={!newMemory.trim() || saving}>
                      {saving ? "Saving…" : "Save memory"}
                    </button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAddOpen(false)}>Cancel</button>
                  </div>
                </div>
              )}
            </div>

            <div className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <h2 style={{ fontFamily: "var(--font-display)", fontSize: 18, fontWeight: 500 }}>Context for the next message</h2>
                <span className="field-caption">
                  ~{sessionTokens.toLocaleString()} / {Math.round(contextLength / 1000)}k tokens · {contextPercent}%
                </span>
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${Math.max(contextPercent, sessionTokens > 0 ? 2 : 0)}%` }} />
              </div>
              <div className="detail-row"><span className="label">System + style</span><span className="value">Built from Tutor settings</span></div>
              <div className="detail-row"><span className="label">Selected excerpt</span><span className="value">Only when attached</span></div>
              <div className="detail-row"><span className="label">Conversation</span><span className="value">~{sessionTokens.toLocaleString()} tokens</span></div>
              <div className="divider" />
              <div className="muted-box" style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 12, lineHeight: "17px" }}>
                <Check size={14} style={{ color: "var(--color-accent)", flexShrink: 0, marginTop: 2 }} />
                Notes and screenshots are included only when attached to the message. Browsing a vault adds nothing to this context.
              </div>
              <button type="button" className="link" style={{ fontSize: 12 }} onClick={() => navigate("/settings")}>
                Tutor teaching settings →
              </button>
            </div>
          </div>

          <aside className="memories-side">
            <div className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h2 style={{ fontFamily: "var(--font-display)", fontSize: 18, fontWeight: 500 }}>Usage and estimated cost</h2>
                <span className="field-caption">Current project</span>
              </div>
              <div className="stat-row">
                <div>
                  <div className="stat-value">{projectSessions.length}</div>
                  <div className="stat-label">sessions</div>
                </div>
                <div>
                  <div className="stat-value">{currentSession?.messages.length ?? 0}</div>
                  <div className="stat-label">messages in thread</div>
                </div>
                <div>
                  <div className="stat-value" style={{ color: "var(--color-accent)" }}>
                    {catalogEntry?.pricing ? `$${estimatedCost.toFixed(3)}` : "—"}
                  </div>
                  <div className="stat-label">estimated</div>
                </div>
              </div>
              <div className="divider" />
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <span className="field-label">Recent tutor activity</span>
                {currentSession ? (
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12.5 }}>
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{currentSession.header.title || "Current thread"}</span>
                    <span className="field-caption">~{sessionTokens.toLocaleString()} tokens</span>
                  </div>
                ) : (
                  <span className="field-caption">No active thread.</span>
                )}
                {projectSessions.slice(0, 3).map((s) => (
                  <div key={s.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12.5 }}>
                    <button type="button" className="link-muted" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} onClick={() => navigate(`/chat/${s.id}`)}>
                      {s.title || "Untitled thread"}
                    </button>
                    <span className="field-caption">{formatRelativeTime(s.updated_at)}</span>
                  </div>
                ))}
              </div>
              <div className="divider" />
              <p className="field-caption" style={{ lineHeight: "17px" }}>
                Costs are estimates using the configured provider’s current pricing. Reading, notes and local library actions cost nothing.
              </p>
              <button type="button" className="btn btn-secondary btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => navigate("/settings")}>
                <RefreshCw size={13} /> Models and key
              </button>
            </div>

            <div className="muted-box" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 12.5, fontWeight: 500 }}>
                <Eye size={14} /> Where to find this
              </div>
              <p className="field-caption" style={{ fontSize: 12, lineHeight: "17px" }}>
                Open Memories from the header, or choose Context in a tutor thread. Usage and cost are always one step from the next message.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
