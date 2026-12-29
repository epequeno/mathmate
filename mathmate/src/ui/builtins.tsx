/**
 * Built-in UI, registered through the same plugin API external contributions
 * use. Bootstrap activates this plugin once at startup (see `bootstrap.ts`).
 */
import { useEffect, useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { cx } from "../lib/clsx";
import type { UiPlugin } from "../lib/uiRegistry";
import { useConfigStore } from "../stores/configStore";
import { messageToText } from "./messageText";
import {
  AssistantMessageBubbleContract,
  ChatAnswerFooterContract,
  ChatComposerAboveContract,
  ChatComposerContract,
  ChatComposerControlsContract,
  ChatComposerFooterContract,
  ChatMessageContract,
  ChatToolbarActionsContract,
  ContextPanelSectionsContract,
  SettingsSectionsContract,
  SidebarFooterContract,
  SidebarHeaderContract,
  ToolResultMessageBubbleContract,
  UserMessageBubbleContract,
  type AnswerFooterProps,
  type AssistantMessageBubbleProps,
} from "./contracts";
import sidebarStyles from "../components/Sidebar/Sidebar.module.css";
import footerStyles from "../components/chat/AnswerFooter.module.css";
import ChatMessage from "../components/ChatMessage";
import ChatInput from "../components/ChatInput";
import { AssistantBubble } from "../components/chat/AssistantBubble";
import { ToolResultBubble } from "../components/chat/ToolResultBubble";
import { UserBubble } from "../components/chat/UserBubble";
import {
  AttachImageControl,
  ComposerDisclaimer,
  ComposerMathPreview,
  LatexControl,
} from "../components/chat/ComposerParts";
import {
  ContextPanelToolbarAction,
  ModelToolbarAction,
  TutorStyleToolbarAction,
} from "../components/chat/ToolbarActions";
import GeneralSettingsSection from "../components/Settings/GeneralSettingsSection";
import ChatSettingsSection from "../components/Settings/ChatSettingsSection";
import ModelsSettingsSection from "../components/Settings/ModelsSettingsSection";
import AboutSettingsSection from "../components/Settings/AboutSettingsSection";
import PluginsSettingsSection from "../components/Settings/PluginsSettingsSection";
import {
  AttachmentsSection,
  ContextWindowSection,
  MemorySection,
  PerMessageSection,
  RelatedNotesSection,
  SessionCostSection,
  ToolCallsSection,
  TokensSection,
} from "../components/context-panel/sections";

function SidebarHeader() {
  return <span className={sidebarStyles.title}>MathMate</span>;
}

function SidebarNavItem({
  to,
  label,
  icon,
}: {
  to: string;
  label: string;
  icon: ReactNode;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const active = location.pathname === to;

  return (
    <button
      onClick={() => navigate(to)}
      className={cx(sidebarStyles.settingsBtn, active && sidebarStyles.settingsBtnActive)}
    >
      {icon}
      {label}
    </button>
  );
}

const PracticeNav = () => (
  <SidebarNavItem
    to="/practice"
    label="Practice"
    icon={
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
        <circle cx="7" cy="7" r="5" stroke="currentColor" strokeWidth="1.2" />
        <path d="M7 4v3l2 2" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
    }
  />
);

const SessionsNav = () => (
  <SidebarNavItem
    to="/sessions"
    label="Session Manager"
    icon={
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
        <rect x="1" y="1" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.2" />
        <rect x="8" y="1" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.2" />
        <rect x="1" y="8" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.2" />
        <rect x="8" y="8" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.2" />
      </svg>
    }
  />
);

const SettingsNav = () => (
  <SidebarNavItem
    to="/settings"
    label="Settings"
    icon={
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
        <circle cx="7" cy="7" r="2.5" stroke="currentColor" strokeWidth="1.2" />
        <path
          d="M7 1v1.5M7 11.5V13M1 7h1.5M11.5 7H13M2.9 2.9l1.06 1.06M10.04 10.04l1.06 1.06M2.9 11.1l1.06-1.06M10.04 3.96l1.06-1.06"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </svg>
    }
  />
);

function BuiltInAssistantBubble(props: AssistantMessageBubbleProps) {
  const timelineEnabled = useConfigStore((s) => s.timelineEnabled);
  return <AssistantBubble {...props} timelineEnabled={timelineEnabled} />;
}

function CopyAnswerButton({ message }: AnswerFooterProps) {
  const [copied, setCopied] = useState(false);
  const text = messageToText(message);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  if (!text) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch (error) {
      console.warn("[ui] could not copy answer:", error);
    }
  };

  return (
    <button
      type="button"
      className={footerStyles.action}
      onClick={() => void copy()}
      title="Copy answer"
    >
      {copied ? <Check size={12} /> : <Copy size={12} />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

export const builtinsPlugin = {
  id: "mathmate.core",
  name: "MathMate core",
  description:
    "Built-in UI: sidebar, settings tabs, plugin manager, chat toolbar, message bubbles, composer, and context panel sections.",
  version: "1.0.0",
  activate(ctx) {
    ctx.registerComponent(SidebarHeaderContract, SidebarHeader);
    ctx.registerComponent(ChatMessageContract, ChatMessage);
    ctx.registerComponent(UserMessageBubbleContract, UserBubble);
    ctx.registerComponent(AssistantMessageBubbleContract, BuiltInAssistantBubble);
    ctx.registerComponent(ToolResultMessageBubbleContract, ToolResultBubble);
    ctx.registerComponent(ChatComposerContract, ChatInput);

    ctx.registerSlot({
      id: "mathmate.sidebar.nav.practice",
      slot: SidebarFooterContract,
      order: 10,
      component: PracticeNav,
    });
    ctx.registerSlot({
      id: "mathmate.sidebar.nav.sessions",
      slot: SidebarFooterContract,
      order: 20,
      component: SessionsNav,
    });
    ctx.registerSlot({
      id: "mathmate.sidebar.nav.settings",
      slot: SidebarFooterContract,
      order: 30,
      component: SettingsNav,
    });

    ctx.registerSlot({
      id: "mathmate.answer.copy",
      slot: ChatAnswerFooterContract,
      order: 10,
      component: CopyAnswerButton,
    });

    ctx.registerSlot({
      id: "mathmate.composer.attach",
      slot: ChatComposerControlsContract,
      order: 10,
      component: AttachImageControl,
    });
    ctx.registerSlot({
      id: "mathmate.composer.latex",
      slot: ChatComposerControlsContract,
      order: 20,
      component: LatexControl,
    });
    ctx.registerSlot({
      id: "mathmate.composer.disclaimer",
      slot: ChatComposerFooterContract,
      order: 10,
      component: ComposerDisclaimer,
    });
    ctx.registerSlot({
      id: "mathmate.composer.mathPreview",
      slot: ChatComposerAboveContract,
      order: 10,
      component: ComposerMathPreview,
    });

    ctx.registerSlot({
      id: "mathmate.toolbar.model",
      slot: ChatToolbarActionsContract,
      order: 10,
      component: ModelToolbarAction,
    });
    ctx.registerSlot({
      id: "mathmate.toolbar.tutorStyle",
      slot: ChatToolbarActionsContract,
      order: 20,
      component: TutorStyleToolbarAction,
    });
    ctx.registerSlot({
      id: "mathmate.toolbar.contextPanel",
      slot: ChatToolbarActionsContract,
      order: 30,
      component: ContextPanelToolbarAction,
    });

    ctx.registerSlot({
      id: "mathmate.settings.general",
      slot: SettingsSectionsContract,
      order: 10,
      meta: { label: "General" },
      component: GeneralSettingsSection,
    });
    ctx.registerSlot({
      id: "mathmate.settings.chat",
      slot: SettingsSectionsContract,
      order: 20,
      meta: { label: "Chat" },
      component: ChatSettingsSection,
    });
    ctx.registerSlot({
      id: "mathmate.settings.models",
      slot: SettingsSectionsContract,
      order: 30,
      meta: { label: "Models" },
      component: ModelsSettingsSection,
    });
    ctx.registerSlot({
      id: "mathmate.settings.plugins",
      slot: SettingsSectionsContract,
      order: 35,
      meta: { label: "Plugins" },
      component: PluginsSettingsSection,
    });
    ctx.registerSlot({
      id: "mathmate.settings.about",
      slot: SettingsSectionsContract,
      order: 40,
      meta: { label: "About" },
      component: AboutSettingsSection,
    });

    ctx.registerSlot({
      id: "mathmate.context.window",
      slot: ContextPanelSectionsContract,
      order: 10,
      component: ContextWindowSection,
    });
    ctx.registerSlot({
      id: "mathmate.context.tokens",
      slot: ContextPanelSectionsContract,
      order: 20,
      component: TokensSection,
    });
    ctx.registerSlot({
      id: "mathmate.context.cost",
      slot: ContextPanelSectionsContract,
      order: 30,
      component: SessionCostSection,
    });
    ctx.registerSlot({
      id: "mathmate.context.relatedNotes",
      slot: ContextPanelSectionsContract,
      order: 40,
      component: RelatedNotesSection,
    });
    ctx.registerSlot({
      id: "mathmate.context.toolCalls",
      slot: ContextPanelSectionsContract,
      order: 50,
      component: ToolCallsSection,
    });
    ctx.registerSlot({
      id: "mathmate.context.attachments",
      slot: ContextPanelSectionsContract,
      order: 60,
      component: AttachmentsSection,
    });
    ctx.registerSlot({
      id: "mathmate.context.perMessage",
      slot: ContextPanelSectionsContract,
      order: 70,
      component: PerMessageSection,
    });
    ctx.registerSlot({
      id: "mathmate.context.memory",
      slot: ContextPanelSectionsContract,
      order: 80,
      component: MemorySection,
    });
  },
} satisfies UiPlugin;
