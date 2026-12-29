import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import {
  AlertTriangle,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  FileText,
  RefreshCw,
  X,
} from "lucide-react";
import { useChatStore } from "../stores/chatStore";
import { useConfigStore } from "../stores/configStore";
import type { Message, MessageSegment } from "../lib/types";
import { adaptLegacyMessage } from "../lib/types";
import { renderMarkdown } from "../lib/renderMarkdown";
import { sanitize } from "../lib/sanitize";
import { Files } from "../lib/api";
import { extractInteractiveSegments } from "../lib/interactiveSegments";
import VizRenderer from "./Visualization/VizRenderer";
import QuizRenderer from "./Quiz/QuizRenderer";
import { ErrorBoundary } from "./ErrorBoundary";
import type { VizSegment, QuizSegment } from "../lib/interactiveSegments";
import { isTurnActive, isStreaming } from "../lib/turn/phase";
import { formatRelativeTime } from "../lib/format";

function MarkdownContent({ text }: { text: string }) {
  const segments = useMemo(() => extractInteractiveSegments(text), [text]);
  return (
    <div className="markdown-body">
      {segments.map((seg, i) => {
        if (seg.type === "html") {
          return (
            <div
              key={i}
              dangerouslySetInnerHTML={{ __html: sanitize(renderMarkdown((seg as { html: string }).html)) }}
            />
          );
        }
        if (seg.type === "viz") {
          return (
            <ErrorBoundary key={i}>
              <VizRenderer segment={seg as VizSegment} />
            </ErrorBoundary>
          );
        }
        if (seg.type === "quiz") {
          return (
            <ErrorBoundary key={i}>
              <QuizRenderer segment={seg as QuizSegment} />
            </ErrorBoundary>
          );
        }
        return null;
      })}
    </div>
  );
}

function ReasoningBlock({ content, streaming = false }: { content: string; streaming?: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const long = content.length > 180;
  const preview = long ? content.slice(0, 180).trimEnd() + "…" : content;

  if (!content.trim()) return null;
  return (
    <div className="reasoning-block">
      <div className="reasoning-head">
        <span className="reasoning-title">Reasoning · plain text</span>
        {streaming ? (
          <span className="field-caption" style={{ fontSize: 11 }}>streaming</span>
        ) : long ? (
          <button type="button" className="link" style={{ fontSize: 12 }} onClick={() => setExpanded((v) => !v)}>
            {expanded ? "Collapse reasoning" : "Show full reasoning"}
            <ChevronDown size={12} style={{ transform: expanded ? "rotate(180deg)" : undefined }} />
          </button>
        ) : (
          <span className="field-caption" style={{ fontSize: 11 }}>Never rendered as math</span>
        )}
      </div>
      <div className={expanded ? "reasoning-body" : "reasoning-preview"}>{expanded ? content : preview}</div>
    </div>
  );
}

interface AssistantViewProps {
  message: Message;
  isStreaming?: boolean;
  streamedText?: string;
  streamedThinking?: string;
  streamSegments?: readonly MessageSegment[];
}

function AssistantMessageView({
  message,
  isStreaming: streaming = false,
  streamedText = "",
  streamedThinking = "",
  streamSegments = [],
}: AssistantViewProps) {
  const segments = useMemo(() => {
    if (streaming && streamSegments.length > 0) return [...streamSegments];
    if (streaming) {
      return [
        ...(streamedThinking ? [{ id: "live-t", ts: "", type: "thinking" as const, content: streamedThinking }] : []),
        ...(streamedText ? [{ id: "live-c", ts: "", type: "content" as const, text: streamedText }] : []),
      ];
    }
    return adaptLegacyMessage(message);
  }, [streaming, streamSegments, streamedThinking, streamedText, message]);

  const thinkingText = useMemo(() => {
    if (streaming) return streamedThinking;
    return segments
      .filter((s): s is Extract<MessageSegment, { type: "thinking" }> => s.type === "thinking")
      .map((s) => s.content)
      .join("\n\n");
  }, [segments, streaming, streamedThinking]);

  const contentSegments = segments.filter((s): s is Extract<MessageSegment, { type: "content" }> => s.type === "content");
  const fallbackText = useMemo(
    () => message.content.filter((p) => p.type === "text").map((p) => p.text ?? "").join("\n"),
    [message],
  );
  const imageParts = message.content.filter((p) => p.type === "image");
  const toolSegments = segments.filter((s) => s.type === "tool_call" || s.type === "tool_result");

  return (
    <div className="assistant-message">
      {imageParts.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {imageParts.map((img, i) => {
            const src = img.data ? `data:${img.mime || "image/jpeg"};base64,${img.data}` : img.url;
            return src ? <img key={i} src={src} alt="Attached" style={{ maxWidth: 260, maxHeight: 200, borderRadius: 6, border: "1px solid var(--color-border)" }} /> : null;
          })}
        </div>
      )}
      <ReasoningBlock content={thinkingText || ""} streaming={streaming} />
      {toolSegments.length > 0 && (
        <div className="field-caption" style={{ fontSize: 11.5 }}>
          {toolSegments.filter((s) => s.type === "tool_call").length} tool call(s) used
        </div>
      )}
      {contentSegments.length > 0 ? (
        contentSegments.map((seg) => (
          <div key={seg.id} className="assistant-content">
            <MarkdownContent text={seg.text} />
          </div>
        ))
      ) : fallbackText && !streaming ? (
        <div className="assistant-content">
          <MarkdownContent text={fallbackText} />
        </div>
      ) : null}
      {streaming && !streamedText && !contentSegments.length && (
        <div className="streaming-placeholder" style={{ padding: "4px 0", display: "flex", gap: 4 }}>
          <span className="loading-dot" />
          <span className="loading-dot" style={{ animationDelay: "0.15s" }} />
          <span className="loading-dot" style={{ animationDelay: "0.3s" }} />
        </div>
      )}
    </div>
  );
}

export function ThreadMessageList({ compact = false }: { compact?: boolean }) {
  const currentSession = useChatStore((s) => s.currentSession);
  const phase = useChatStore((s) => s.phase);
  const streamedText = useChatStore((s) => s.streamedText);
  const streamedThinking = useChatStore((s) => s.streamedThinking);
  const streamSegments = useChatStore((s) => s.streamSegments);
  const clearError = useChatStore((s) => s.clearError);
  const visionWarning = useChatStore((s) => s.visionWarning);
  const clearVisionWarning = useChatStore((s) => s.clearVisionWarning);

  const messages = currentSession?.messages ?? [];
  const active = isTurnActive(phase);
  const streaming = isStreaming(phase);
  const error = phase.kind === "errored" ? phase.error : null;
  const aborted = phase.kind === "aborted";

  return (
    <>
      {visionWarning && (
        <div className="error-box" style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}>
          <AlertTriangle size={14} />
          <span style={{ flex: 1 }}>{visionWarning}</span>
          <button type="button" className="icon-btn" onClick={clearVisionWarning}><X size={13} /></button>
        </div>
      )}
      {error && (
        <div className="error-box" style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 12.5 }}>
          <AlertTriangle size={15} style={{ color: "var(--color-red)", flexShrink: 0, marginTop: 2 }} />
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 500, color: "var(--color-red)" }}>Reply interrupted</div>
            <div>{error.message}</div>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={clearError}>
            <X size={13} /> Dismiss
          </button>
        </div>
      )}
      {aborted && !messages.some((m) => m.role === "assistant" && m.content.some((p) => p.text?.includes("(cancelled)"))) && (
        <div className="error-box" style={{ fontSize: 12.5 }}>Reply stopped. Partial text was kept; nothing else was discarded.</div>
      )}

      {messages.map((message) => {
        if (message.role === "system") return null;
        if (message.role === "user") {
          const text = message.content.filter((p) => p.type === "text").map((p) => p.text ?? "").join("\n");
          const images = message.content.filter((p) => p.type === "image");
          return (
            <div key={message.id} className="message-row user">
              <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 5, maxWidth: "100%" }}>
                {images.length > 0 && (
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "flex-end" }}>
                    {images.map((img, i) => {
                      const src = img.data ? `data:${img.mime || "image/jpeg"};base64,${img.data}` : img.url;
                      return src ? (
                        <img key={i} src={src} alt="Attached" style={{ maxWidth: compact ? 180 : 260, maxHeight: compact ? 140 : 200, borderRadius: 6, border: "1px solid var(--color-border)" }} />
                      ) : null;
                    })}
                  </div>
                )}
                {text && <div className="user-bubble">{text}</div>}
                {!compact && message.created_at && (
                  <span className="field-caption" style={{ fontSize: 11 }}>{formatRelativeTime(message.created_at)}</span>
                )}
              </div>
            </div>
          );
        }
        if (message.role === "assistant") {
          return (
            <div key={message.id} className="message-row assistant">
              <AssistantMessageView message={message} />
            </div>
          );
        }
        return null;
      })}

      {active && (
        <div className="message-row assistant">
          <AssistantMessageView
            message={{ id: "streaming", role: "assistant", segments: [], content: [] }}
            isStreaming={streaming}
            streamedText={streamedText}
            streamedThinking={streamedThinking}
            streamSegments={streamSegments}
          />
        </div>
      )}
    </>
  );
}

export function ThreadComposer({ compact = false, placeholder = "Ask a math question…" }: { compact?: boolean; placeholder?: string }) {
  const inputText = useChatStore((s) => s.inputText);
  const setInputText = useChatStore((s) => s.setInputText);
  const sendMessage = useChatStore((s) => s.sendMessage);
  const cancelStream = useChatStore((s) => s.cancelStream);
  const phase = useChatStore((s) => s.phase);
  const pendingImages = useChatStore((s) => s.pendingImages);
  const attachImage = useChatStore((s) => s.attachImage);
  const removePendingImage = useChatStore((s) => s.removePendingImage);
  const providers = useConfigStore((s) => s.providers);
  const model = useChatStore((s) => s.model);
  const sessionModel = useChatStore((s) => s.currentSession?.header.model);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [attachError, setAttachError] = useState<string | null>(null);

  const streaming = isStreaming(phase);
  const active = isTurnActive(phase);
  const canSend = !active && (inputText.trim().length > 0 || pendingImages.length > 0);
  const modelName = model || sessionModel || providers[0]?.default_model || "";

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 160) + "px";
  }, [inputText]);

  const handleAttach = useCallback(async () => {
    try {
      const selected = await open({
        multiple: true,
        filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg", "gif", "webp"] }],
      });
      if (!selected) return;
      const paths = Array.isArray(selected) ? selected : [selected as string];
      for (const path of paths) {
        const b64 = await Files.readBase64(path);
        const ext = path.split(".").pop()?.toLowerCase() ?? "png";
        const mime = ext === "jpg" ? "image/jpeg" : ext === "webp" ? "image/webp" : `image/${ext}`;
        attachImage(b64, mime);
      }
    } catch {
      setAttachError("Could not load image. Please try again.");
      window.setTimeout(() => setAttachError(null), 3000);
    }
  }, [attachImage]);

  const submit = useCallback(() => {
    if (streaming) {
      cancelStream();
      return;
    }
    if (!canSend) return;
    void sendMessage();
    const el = textareaRef.current;
    if (el) el.style.height = "auto";
  }, [streaming, cancelStream, canSend, sendMessage]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, width: "100%" }}>
      {pendingImages.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
          {pendingImages.map((img, i) => (
            <div key={i} className="attachment-chip">
              <img className="attachment-thumb" src={`data:${img.mime};base64,${img.data}`} alt={`Attachment ${i + 1}`} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 12.5, fontWeight: 500 }}>Screenshot · attached</div>
                <div className="field-caption" style={{ fontSize: 11 }}>Included with this message</div>
              </div>
              <button type="button" className="icon-btn" style={{ width: 24, height: 24 }} onClick={() => removePendingImage(i)} title="Remove image">
                <X size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
      {attachError && <div className="error-box" style={{ fontSize: 12 }}>{attachError}</div>}

      {compact ? (
        <div className="composer-box">
          <textarea
            ref={textareaRef}
            className="composer-input"
            rows={1}
            value={inputText}
            placeholder={placeholder}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
              if (e.key === "Escape" && streaming) cancelStream();
            }}
          />
          <div className="composer-row">
            <div className="composer-tools">
              <button type="button" className="icon-btn" onClick={() => void handleAttach()} title="Attach image">
                <Camera size={16} />
              </button>
              <button
                type="button"
                className="icon-btn"
                title="Insert math"
                onClick={() => setInputText(inputText + (inputText ? " " : "") + "\\( \\)")}
              >
                <span style={{ fontFamily: "var(--font-display)", fontSize: 16 }}>Σ</span>
              </button>
              <span className="field-caption" style={{ fontSize: 11.5 }}>
                {streaming ? "Streaming reply…" : canSend ? "Enter to send" : "Draft kept"}
              </span>
            </div>
            {streaming ? (
              <button type="button" className="send-btn stop" onClick={cancelStream} title="Stop generation">
                <span style={{ width: 8, height: 8, background: "currentColor", borderRadius: 1 }} />
                Stop
              </button>
            ) : (
              <button type="button" className="send-btn" disabled={!canSend} onClick={submit} title="Send">
                <ChevronDown size={17} style={{ transform: "rotate(180deg)" }} strokeWidth={1.8} />
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="thread-composer">
          <textarea
            ref={textareaRef}
            rows={1}
            value={inputText}
            placeholder="Ask a follow-up or start a new question…"
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
              if (e.key === "Escape" && streaming) cancelStream();
            }}
          />
          <div className="composer-row">
            <div className="composer-tools">
              <button type="button" className="icon-btn" onClick={() => void handleAttach()} title="Attach image">
                <Camera size={16} />
              </button>
              <button
                type="button"
                className="icon-btn"
                title="Insert math"
                onClick={() => setInputText(inputText + (inputText ? " " : "") + "\\( \\)")}
              >
                <span style={{ fontFamily: "var(--font-display)", fontSize: 16 }}>Σ</span>
              </button>
              <span className="field-caption" style={{ fontSize: 11.5 }}>
                {modelName ? `Sends to configured provider · ${modelName}` : "Configure a provider in Settings on first use"}
              </span>
            </div>
            {streaming ? (
              <button type="button" className="send-btn stop" onClick={cancelStream} title="Stop generation">
                <span style={{ width: 8, height: 8, background: "currentColor", borderRadius: 1 }} />
                Stop
              </button>
            ) : (
              <button type="button" className="send-btn" disabled={!canSend} onClick={submit} title="Send">
                <ChevronDown size={17} style={{ transform: "rotate(180deg)" }} strokeWidth={1.8} />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function AnswerActions({ message }: { message: Message }) {
  const [copied, setCopied] = useState(false);
  const text = message.content.filter((p) => p.type === "text").map((p) => p.text ?? "").join("\n");
  if (!text) return null;
  return (
    <div className="answer-actions">
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1500);
          } catch {
            /* clipboard unavailable */
          }
        }}
      >
        {copied ? <Check size={13} /> : <Copy size={13} />}
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

export function ThreadEmpty({ onPrompt }: { onPrompt?: () => void }) {
  return (
    <div className="notes-empty" style={{ flex: 1 }}>
      <span className="circle"><FileText size={19} /></span>
      <div style={{ fontFamily: "var(--font-display)", fontSize: 18, fontWeight: 500 }}>Start a thread</div>
      <p className="field-caption" style={{ maxWidth: 340 }}>
        Ask about a selected equation, a screenshot or the page you are reading.
      </p>
      {onPrompt && (
        <button type="button" className="btn btn-secondary btn-sm" onClick={onPrompt}>
          <RefreshCw size={13} /> New thread
        </button>
      )}
    </div>
  );
}
