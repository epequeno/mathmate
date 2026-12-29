import { useEffect, useMemo } from "react";
import { X } from "lucide-react";
import { useChatStore } from "../stores/chatStore";
import { useConfigStore } from "../stores/configStore";
import type { Message, MessageSegment } from "../lib/types";
import { SlotOutlet } from "./ui/RegistryOutlet";
import { ContextPanelSectionsContract } from "../ui/contracts";

interface ContextPanelProps {
  onClose: () => void;
}

// ─── Token helpers ────────────────────────────────────────────────────────────

function estimateTokens(text: string): number {
  return Math.round(text.length / 4);
}

function computeDuration(start: string, end: string): string {
  try {
    const diff = new Date(end).getTime() - new Date(start).getTime();
    if (diff < 0) return "—";
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "< 1 min";
    if (mins < 60) return `${mins}m`;
    return `${Math.floor(mins / 60)}h ${mins % 60}m`;
  } catch {
    return "—";
  }
}

// ─── Derived session stats ────────────────────────────────────────────────────

function useSessionStats(messages: Message[]) {
  return useMemo(() => {
    let promptChars = 0;
    let completionChars = 0;
    let reasoningChars = 0;

    const toolCalls: { tool_name: string; args: string; call_id: string }[] = [];
    const attachments: { name: string; sizeKb: number; msgIndex: number }[] = [];
    const perMessage: { preview: string; tokens: number; role: string }[] = [];

    messages.forEach((msg, idx) => {
      const textLen = msg.content
        .filter((p) => p.type === "text")
        .reduce((acc, p) => acc + (p.text?.length ?? 0), 0);

      if (msg.role === "user") {
        promptChars += textLen;
        msg.content.filter((p) => p.type === "image").forEach((p) => {
          const sizeKb = p.data ? Math.round((p.data.length * 3) / 4 / 1024) : 0;
          attachments.push({ name: `image-${idx + 1}.png`, sizeKb, msgIndex: idx + 1 });
        });
      } else if (msg.role === "assistant") {
        completionChars += textLen;
        if (msg.thinking) reasoningChars += msg.thinking.length;
      }

      (msg.segments ?? []).forEach((seg: MessageSegment) => {
        if (seg.type === "tool_call") {
          const firstArgVal = Object.values(seg.arguments ?? {})[0];
          const args = typeof firstArgVal === "string" ? firstArgVal : JSON.stringify(seg.arguments ?? {}).slice(0, 40);
          toolCalls.push({ tool_name: seg.tool_name, args, call_id: seg.call_id });
        }
        if (seg.type === "thinking") {
          reasoningChars += seg.content?.length ?? 0;
        }
      });

      if (msg.role !== "system") {
        const preview = msg.content.find((p) => p.type === "text")?.text ?? "";
        perMessage.push({
          role: msg.role,
          preview: preview.slice(0, 40),
          tokens: estimateTokens(preview),
        });
      }
    });

    const promptTokens = estimateTokens("x".repeat(promptChars));
    const completionTokens = estimateTokens("x".repeat(completionChars));
    const reasoningTokens = estimateTokens("x".repeat(reasoningChars));
    const totalTokens = promptTokens + completionTokens + reasoningTokens;

    return { promptTokens, completionTokens, reasoningTokens, totalTokens, toolCalls, attachments, perMessage };
  }, [messages]);
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function ContextPanel({ onClose }: ContextPanelProps) {
  const currentSession = useChatStore((s) => s.currentSession);
  const model = useChatStore((s) => s.model);
  const modelCatalog = useConfigStore((s) => s.modelCatalog);
  const loadCachedModelCatalog = useConfigStore((s) => s.loadCachedModelCatalog);

  useEffect(() => {
    loadCachedModelCatalog();
  }, []);

  const messages = currentSession?.messages ?? [];
  const { promptTokens, completionTokens, reasoningTokens, totalTokens, toolCalls, attachments, perMessage } =
    useSessionStats(messages);

  // Look up model context window and pricing from catalog
  const activeModelId = currentSession?.header.model ?? model ?? "";
  const catalogEntry = useMemo(
    () => modelCatalog?.models.find((m) => m.id === activeModelId),
    [modelCatalog, activeModelId],
  );
  const contextMax = catalogEntry?.context_length ?? 128_000;
  const usagePct = contextMax > 0 ? Math.min((totalTokens / contextMax) * 100, 100) : 0;

  // Estimate session cost
  const promptRate = parseFloat(catalogEntry?.pricing?.prompt ?? "0");
  const completionRate = parseFloat(catalogEntry?.pricing?.completion ?? "0");
  const sessionCost = promptTokens * promptRate + completionTokens * completionRate;

  const sessionDuration = currentSession
    ? computeDuration(currentSession.header.created_at, currentSession.header.updated_at)
    : "—";

  const userCount = messages.filter((m) => m.role === "user").length;
  const assistantCount = messages.filter((m) => m.role === "assistant").length;

  // Bar fill colour: green → yellow → red as context fills
  const barColor =
    usagePct > 85 ? "var(--color-red, #ef4444)" : usagePct > 60 ? "#f59e0b" : "var(--color-accent)";

  const sectionProps = {
    session: currentSession,
    messageCount: messages.length,
    userCount,
    assistantCount,
    sessionDuration,
    totalTokens,
    promptTokens,
    completionTokens,
    reasoningTokens,
    contextMax,
    usagePct,
    barColor,
    promptRate,
    completionRate,
    sessionCost,
    toolCalls,
    attachments,
    perMessage,
  };

  return (
    <div
      style={{
        width: 280,
        minWidth: 280,
        background: "var(--color-bg-elevated)",
        borderLeft: "1px solid var(--color-border)",
        display: "flex",
        flexDirection: "column",
        height: "100%",
        overflow: "hidden",
      }}
    >
      {/* ── Header ── */}
      <div
        style={{
          padding: "12px 16px",
          borderBottom: "1px solid var(--color-border)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexShrink: 0,
        }}
      >
        <span style={{ fontSize: 14, fontWeight: 600, color: "var(--color-text-primary)" }}>
          Context
        </span>
        <button
          onClick={onClose}
          style={{ background: "none", border: "none", cursor: "pointer", color: "var(--color-text-tertiary)", display: "flex", padding: 2 }}
        >
          <X size={14} />
        </button>
      </div>

      <div style={{ flex: 1, overflowY: "auto" }}>
        {/* Sections register through the context panel slot */}
        <SlotOutlet slot={ContextPanelSectionsContract} props={sectionProps} />
      </div>
    </div>
  );
}
