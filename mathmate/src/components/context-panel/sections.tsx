import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FileText, Search, Trash2 } from "lucide-react";
import { useMemoryStore } from "../../stores/memoryStore";
import { useVaultStore } from "../../stores/vaultStore";
import { Vault as VaultApi } from "../../lib/api";
import type { ContextPanelSectionProps } from "../../ui/contracts";
import {
  MetaChip,
  PanelSection,
  SectionHeader,
  StackedBar,
  TokenRow,
  fmtContextMax,
  fmtCost,
  fmtRate,
  fmtTokens,
} from "./shared";

export function ContextWindowSection({
  messageCount,
  userCount,
  assistantCount,
  sessionDuration,
  totalTokens,
  contextMax,
  usagePct,
  barColor,
}: ContextPanelSectionProps) {
  return (
    <PanelSection>
      <SectionHeader
        left="Context Window"
        right={
          <span style={{ fontFamily: "var(--font-mono, monospace)", fontSize: 11 }}>
            {fmtContextMax(contextMax)}
          </span>
        }
      />
      <div
        style={{
          height: 6,
          borderRadius: 3,
          background: "var(--color-surface)",
          overflow: "hidden",
          margin: "8px 0 6px",
        }}
      >
        <div
          style={{
            width: `${usagePct}%`,
            height: "100%",
            borderRadius: 3,
            background: barColor,
            transition: "width 0.4s ease",
          }}
        />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <span style={{ fontSize: 18, fontWeight: 600, color: "var(--color-text-primary)", letterSpacing: "-0.02em" }}>
          {fmtTokens(totalTokens)}
        </span>
        <span style={{ fontSize: 11, color: "var(--color-text-tertiary)" }}>
          {usagePct < 0.1 ? "<0.1" : usagePct.toFixed(1)}% used
        </span>
      </div>
      <span style={{ fontSize: 11, color: "var(--color-text-tertiary)", display: "block", marginTop: 2 }}>
        tokens used this session
      </span>
      <div style={{ display: "flex", gap: 12, marginTop: 10, flexWrap: "wrap" }}>
        <MetaChip label="msgs" value={String(messageCount)} />
        <MetaChip label="user" value={String(userCount)} />
        <MetaChip label="asst" value={String(assistantCount)} />
        <MetaChip label="time" value={sessionDuration} />
      </div>
    </PanelSection>
  );
}

export function TokensSection({
  promptTokens,
  completionTokens,
  reasoningTokens,
  totalTokens,
}: ContextPanelSectionProps) {
  return (
    <PanelSection>
      <SectionHeader left="Tokens" />
      <TokenRow label="Prompt" value={promptTokens} color="var(--color-accent)" />
      <TokenRow label="Completion" value={completionTokens} color="#22c55e" />
      {reasoningTokens > 0 && (
        <TokenRow label="Reasoning" value={reasoningTokens} color="#a78bfa" />
      )}
      {totalTokens > 0 && (
        <StackedBar
          segments={[
            { value: promptTokens, color: "var(--color-accent)" },
            { value: completionTokens, color: "#22c55e" },
            { value: reasoningTokens, color: "#a78bfa" },
          ]}
          total={totalTokens}
        />
      )}
    </PanelSection>
  );
}

export function SessionCostSection({
  promptRate,
  completionRate,
  sessionCost,
}: ContextPanelSectionProps) {
  if (promptRate <= 0 && completionRate <= 0) return null;

  return (
    <PanelSection>
      <SectionHeader left="Session Cost" />
      <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginTop: 4 }}>
        <span style={{ fontSize: 22, fontWeight: 600, color: "var(--color-text-primary)", letterSpacing: "-0.02em" }}>
          {fmtCost(sessionCost)}
        </span>
        <span style={{ fontSize: 11, color: "var(--color-text-tertiary)" }}>USD</span>
      </div>
      <span style={{ fontSize: 11, color: "var(--color-text-tertiary)", marginTop: 4, display: "block" }}>
        {fmtRate(promptRate)} in · {fmtRate(completionRate)} out
      </span>
    </PanelSection>
  );
}

export function RelatedNotesSection({ session }: ContextPanelSectionProps) {
  const navigate = useNavigate();
  const synapseRunning = useVaultStore((s) => s.synapseRunning);
  const [relatedNotes, setRelatedNotes] = useState<{ path: string; title: string }[]>([]);
  const [relatedLoading, setRelatedLoading] = useState(false);

  // Debounced related-notes search on last 3 user messages.
  // Sanitize query for FTS5: strip special characters that break FTS5 syntax.
  const relatedQuery = useMemo(() => {
    if (!session) return "";
    const userMessages = session.messages
      .filter((m) => m.role === "user")
      .slice(-3)
      .map((m) => m.content.filter((p) => p.type === "text").map((p) => p.text).join(" "))
      .join(" ")
      .slice(0, 200);
    return userMessages.replace(/[^\w\s-]/g, "").replace(/\s+/g, " ").trim();
  }, [session?.messages?.length]);

  useEffect(() => {
    if (!synapseRunning || !relatedQuery.trim()) {
      setRelatedNotes([]);
      return;
    }
    const timer = setTimeout(async () => {
      setRelatedLoading(true);
      try {
        const raw = await VaultApi.synapseCall<unknown>("note_search", { query: relatedQuery, limit: 5 });
        const entries = Array.isArray(raw) ? raw : (raw as Record<string, unknown>).results ?? [];
        setRelatedNotes(
          (entries as { path: string; title: string }[]).map((n) => ({
            path: n.path,
            title: n.title || n.path.split("/").pop()?.replace(/\.md$/i, "") || n.path,
          })),
        );
      } catch {
        setRelatedNotes([]);
      } finally {
        setRelatedLoading(false);
      }
    }, 1500);
    return () => clearTimeout(timer);
  }, [relatedQuery, synapseRunning]);

  if (!session || !synapseRunning) return null;

  return (
    <PanelSection>
      <SectionHeader left="Related Notes" />
      {relatedLoading ? (
        <div style={{ fontSize: 11, color: "var(--color-text-tertiary)", padding: "4px 0" }}>
          Searching…
        </div>
      ) : relatedNotes.length > 0 ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 4 }}>
          {relatedNotes.slice(0, 5).map((note) => (
            <button
              key={note.path}
              onClick={() => {
                useVaultStore.getState().navigateToNote(note.path);
                navigate("/vault");
              }}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "4px 6px",
                borderRadius: 4,
                border: "none",
                background: "transparent",
                cursor: "pointer",
                fontSize: 11,
                color: "var(--color-accent-light)",
                textAlign: "left",
                width: "100%",
              }}
            >
              <FileText size={11} style={{ flexShrink: 0 }} />
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {note.title || note.path.split("/").pop()?.replace(/\.md$/i, "")}
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </PanelSection>
  );
}

export function ToolCallsSection({ toolCalls }: ContextPanelSectionProps) {
  if (toolCalls.length === 0) return null;

  return (
    <PanelSection>
      <SectionHeader left="Tool Calls" right={<span>{toolCalls.length} this session</span>} />
      <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 6 }}>
        {toolCalls.slice(-6).map((tc, i) => (
          <div key={tc.call_id || i} style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
            <span style={{ color: "var(--color-accent)", marginTop: 2, flexShrink: 0 }}>
              <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor">
                <path d="M1 9L9 1M9 1H4M9 1V6" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" fill="none" />
              </svg>
            </span>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 12, fontWeight: 500, color: "var(--color-text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {tc.tool_name}
              </div>
              {tc.args && (
                <div style={{ fontSize: 11, color: "var(--color-text-tertiary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {tc.args}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </PanelSection>
  );
}

export function AttachmentsSection({ attachments }: ContextPanelSectionProps) {
  if (attachments.length === 0) return null;

  return (
    <PanelSection>
      <SectionHeader left="Attachments" />
      <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 6 }}>
        {attachments.map((att, i) => (
          <div key={i} style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ color: "var(--color-text-tertiary)", flexShrink: 0 }}>
              <rect x="2" y="1" width="12" height="14" rx="2" stroke="currentColor" strokeWidth="1.2" />
              <circle cx="6" cy="6" r="1" fill="currentColor" />
              <path d="M2 11l3-3 2 2 3-4 4 5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" fill="none" />
            </svg>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 12, fontWeight: 500, color: "var(--color-text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {att.name}
              </div>
              <div style={{ fontSize: 11, color: "var(--color-text-tertiary)" }}>
                {att.sizeKb > 0 ? `${att.sizeKb} KB · ` : ""}added in msg {att.msgIndex}
              </div>
            </div>
          </div>
        ))}
      </div>
    </PanelSection>
  );
}

export function PerMessageSection({ perMessage }: ContextPanelSectionProps) {
  if (perMessage.length === 0) return null;

  return (
    <PanelSection>
      <SectionHeader left="Per Message" />
      <div style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 6 }}>
        {perMessage.slice(-6).map((m, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span
              style={{
                width: 5,
                height: 5,
                borderRadius: "50%",
                background: m.role === "user" ? "var(--color-accent)" : "#22c55e",
                flexShrink: 0,
              }}
            />
            <span
              style={{
                flex: 1,
                fontSize: 11,
                color: "var(--color-text-secondary)",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {m.preview || "(no text)"}
            </span>
            <span style={{ fontSize: 11, color: "var(--color-text-tertiary)", flexShrink: 0 }}>
              {m.tokens.toLocaleString()}
            </span>
          </div>
        ))}
      </div>
    </PanelSection>
  );
}

export function MemorySection() {
  const { memories, queryMemories, forgetMemory } = useMemoryStore();
  const [memoryQuery, setMemoryQuery] = useState("");

  useEffect(() => {
    queryMemories("", 10);
  }, []);

  return (
    <PanelSection>
      <SectionHeader left="Memory" />
      <div style={{ display: "flex", gap: 4, marginTop: 6, marginBottom: 8 }}>
        <div style={{ flex: 1, position: "relative" }}>
          <Search size={11} style={{ position: "absolute", left: 7, top: "50%", transform: "translateY(-50%)", color: "var(--color-text-tertiary)", pointerEvents: "none" }} />
          <input
            type="text"
            value={memoryQuery}
            onChange={(e) => setMemoryQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && queryMemories(memoryQuery, 20)}
            placeholder="Search memories…"
            style={{
              width: "100%",
              padding: "5px 8px 5px 24px",
              border: "1px solid var(--color-border)",
              borderRadius: 6,
              background: "var(--color-surface)",
              color: "var(--color-text-primary)",
              fontSize: 11,
              fontFamily: "inherit",
              outline: "none",
              boxSizing: "border-box",
            }}
          />
        </div>
        <button
          onClick={() => queryMemories(memoryQuery, 20)}
          style={{
            padding: "5px 10px",
            border: "none",
            borderRadius: 6,
            background: "var(--color-accent)",
            color: "#fff",
            cursor: "pointer",
            fontSize: 11,
            fontFamily: "inherit",
            flexShrink: 0,
          }}
        >
          Go
        </button>
      </div>
      {memories.length === 0 ? (
        <p style={{ fontSize: 11, color: "var(--color-text-tertiary)", textAlign: "center", padding: "8px 0" }}>
          No memories stored yet.
        </p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {memories.slice(0, 8).map((m) => (
            <div
              key={m.id}
              style={{ padding: "6px 8px", background: "var(--color-surface)", borderRadius: 6 }}
            >
              <p
                style={{
                  fontSize: 11,
                  color: "var(--color-text-primary)",
                  lineHeight: 1.4,
                  display: "-webkit-box",
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: "vertical",
                  overflow: "hidden",
                  marginBottom: 3,
                }}
              >
                {m.content}
              </p>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ fontSize: 10, color: "var(--color-text-tertiary)" }}>
                  score {m.score.toFixed(1)}
                </span>
                <button
                  onClick={() => forgetMemory(m.id)}
                  style={{ background: "none", border: "none", cursor: "pointer", color: "var(--color-red, #ef4444)", display: "flex", padding: 0 }}
                  title="Forget"
                >
                  <Trash2 size={11} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </PanelSection>
  );
}
