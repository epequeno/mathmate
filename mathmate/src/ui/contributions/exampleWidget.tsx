/**
 * Proof-of-concept contribution.
 *
 * Dropping this file into `src/ui/contributions/` is the whole installation
 * step: `bootstrap.ts` loads every module in that folder and activates its
 * default `UiPlugin`. Delete the file (or dispose the plugin handle) to remove
 * both widgets without touching Sidebar.tsx, ChatMessage.tsx, SettingsPage.tsx
 * or ContextPanel.tsx.
 */
import { useEffect, useState } from "react";
import { CalendarDays, Check, Copy } from "lucide-react";
import type { UiPlugin } from "../../lib/uiRegistry";
import { useChatStore } from "../../stores/chatStore";
import { messageToText } from "../messageText";
import {
  ChatAnswerFooterContract,
  SidebarFooterContract,
  type AnswerFooterProps,
} from "../contracts";
import styles from "./exampleWidget.module.css";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function WeeklySessions() {
  const sessionList = useChatStore((state) => state.sessionList);
  const cutoff = Date.now() - WEEK_MS;
  const count = sessionList.filter((session) => {
    const created = Date.parse(session.created_at);
    return Number.isFinite(created) && created >= cutoff;
  }).length;

  return (
    <div className={styles.stat} title="Sessions created in the last 7 days">
      <CalendarDays size={14} />
      {count} {count === 1 ? "session" : "sessions"} this week
    </div>
  );
}

function extractLatex(text: string): string {
  const matches = text.match(/\$\$[\s\S]*?\$\$|\$[^$\n]+?\$/g);
  return matches ? matches.join("\n") : "";
}

function CopyLatexButton({ message }: AnswerFooterProps) {
  const [copied, setCopied] = useState(false);
  const latex = extractLatex(messageToText(message));

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  if (!latex) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(latex);
      setCopied(true);
    } catch (error) {
      console.warn("[ui] could not copy LaTeX:", error);
    }
  };

  return (
    <button
      type="button"
      className={styles.action}
      onClick={() => void copy()}
      title="Copy the answer's LaTeX"
    >
      {copied ? <Check size={12} /> : <Copy size={12} />}
      {copied ? "Copied" : "Copy LaTeX"}
    </button>
  );
}

export default {
  id: "example.widgets",
  name: "Example widgets",
  description:
    "Demo contribution: weekly session counter in the sidebar and Copy LaTeX on answers. Toggle it off in Settings → Plugins.",
  version: "0.1.0",
  activate(ctx) {
    ctx.registerSlot({
      id: "example.sidebar.week",
      slot: SidebarFooterContract,
      order: 40,
      component: WeeklySessions,
    });
    ctx.registerSlot({
      id: "example.answer.latex",
      slot: ChatAnswerFooterContract,
      order: 20,
      component: CopyLatexButton,
    });
  },
} satisfies UiPlugin;
