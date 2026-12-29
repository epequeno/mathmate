/**
 * MathMate's extension-point contracts.
 *
 * Each exported token or slot is a contract: its id, its props type and the
 * guarantees documented here. Pages render the extension point through
 * `TokenOutlet` / `SlotOutlet`; plugins contribute through a `PluginContext`.
 * Treat prop objects as read-only. Do not rely on internal state of the
 * component that renders the point.
 */
import { defineSlot, defineToken } from "../lib/uiRegistry";
import type { Message, MessageSegment, Session } from "../lib/types";

// ─── Sidebar ────────────────────────────────────────────────────────────────

/** The sidebar's header content. Rendered once, at the top of the sidebar. */
export const SidebarHeaderContract = defineToken({
  id: "sidebar.header",
  description:
    "Replaceable content of the sidebar header. Props: none. Keep it to a single inline title element.",
});

/**
 * Rows under the sidebar footer divider. Built-ins: Practice, Session Manager,
 * Settings. Extra entries append below them unless ordered earlier.
 * Props: none.
 */
export const SidebarFooterContract = defineSlot({
  id: "sidebar.footer",
  description:
    "Rows under the sidebar footer divider. Props: none. Entries should render one full-width row.",
});

// ─── Chat ───────────────────────────────────────────────────────────────────

export interface AnswerFooterProps {
  /** The finished assistant message. Never a streaming placeholder. */
  readonly message: Message;
}

/**
 * Actions under a finished assistant answer. Rendered only for completed
 * assistant messages; entries that have nothing to offer return null.
 */
export const ChatAnswerFooterContract = defineSlot<AnswerFooterProps>({
  id: "chat.answerFooter",
  description:
    "Actions under a finished assistant answer. Props: { message } where message is a completed assistant message.",
});

export interface ChatMessageProps {
  readonly message: Message;
  readonly isStreaming?: boolean;
  readonly streamedText?: string;
  readonly streamedThinking?: string;
  /** Live segments during streaming. */
  readonly streamSegments?: readonly MessageSegment[];
}

/**
 * One entry of the chat transcript, replacing the built-in message row.
 * Built-in: `ChatMessage` (role row, role label, role bubble, answer footer).
 */
export const ChatMessageContract = defineToken<ChatMessageProps>({
  id: "chat.message",
  description:
    "One chat transcript entry. Props: { message, isStreaming?, streamedText?, streamedThinking?, streamSegments? }.",
});

export interface UserMessageBubbleProps {
  readonly message: Message;
}

/** The body of a user message. Built-in: `UserBubble`. Props: { message } (role user). */
export const UserMessageBubbleContract = defineToken<UserMessageBubbleProps>({
  id: "chat.message.userBubble",
  description: "Body of a user message. Props: { message } where role is user.",
});

export interface AssistantMessageBubbleProps {
  readonly message: Message;
  readonly isStreaming?: boolean;
  readonly streamedText?: string;
  readonly streamedThinking?: string;
  readonly streamSegments?: readonly MessageSegment[];
}

/**
 * The body of an assistant message, including reasoning, segments, widgets and
 * markdown. Built-in: `AssistantBubble` (reads the timeline flag from config).
 */
export const AssistantMessageBubbleContract =
  defineToken<AssistantMessageBubbleProps>({
    id: "chat.message.assistantBubble",
    description:
      "Body of an assistant message. Props: { message, isStreaming?, streamedText?, streamedThinking?, streamSegments? }.",
  });

export interface ToolResultMessageBubbleProps {
  readonly message: Message;
}

/** The body of a tool-result message. Built-in: `ToolResultBubble`. Props: { message }. */
export const ToolResultMessageBubbleContract =
  defineToken<ToolResultMessageBubbleProps>({
    id: "chat.message.toolResultBubble",
    description: "Body of a tool-result message. Props: { message } where role is tool.",
  });

// ─── Composer ───────────────────────────────────────────────────────────────

/**
 * Replaceable chat composer. Built-in: `ChatInput` (container, drag/drop,
 * textarea, command popup, thumbnails, send/stop, and the composer slots).
 */
export const ChatComposerContract = defineToken({
  id: "chat.composer",
  description:
    "Whole chat composer. Props: none. Renders above the transcript's input mount point.",
});

export interface ChatComposerControlsProps {
  readonly streaming: boolean;
  readonly canSend: boolean;
  readonly recentImagesOpen: boolean;
  readonly onToggleRecentImages: () => void;
  readonly onOpenLatex: () => void;
}

/**
 * Controls beside the composer textarea. Built-ins: attach-image toggle and
 * the LaTeX palette button. Entries render compact tool buttons.
 */
export const ChatComposerControlsContract = defineSlot<ChatComposerControlsProps>({
  id: "chat.composer.controls",
  description:
    "Controls inside the composer input pill. Props: { streaming, canSend, recentImagesOpen, onToggleRecentImages, onOpenLatex }.",
});

export interface ChatComposerFooterProps {
  readonly streaming: boolean;
  readonly canSend: boolean;
  readonly inputText: string;
}

/**
 * Row under the composer input pill. Built-in: the disclaimer text.
 * Entries render inline footer content.
 */
export const ChatComposerFooterContract = defineSlot<ChatComposerFooterProps>({
  id: "chat.composer.footer",
  description:
    "Footer row under the composer input pill. Props: { streaming, canSend, inputText }.",
});

export interface ChatComposerAboveProps {
  readonly inputText: string;
  readonly latexPreview: string;
}

/**
 * Accessories rendered above the composer (directly below the transcript).
 * Built-in: the live KaTeX preview (`MathComposer`).
 */
export const ChatComposerAboveContract = defineSlot<ChatComposerAboveProps>({
  id: "chat.composer.above",
  description:
    "Content above the composer. Props: { inputText, latexPreview }. Entries return null when they have nothing to show.",
});

export interface ChatToolbarActionProps {
  readonly onToggleContextPanel?: () => void;
  readonly contextPanelVisible?: boolean;
  readonly onOpenProjectSettings?: () => void;
}

/**
 * Right-side controls in the chat toolbar, rendered in order after the
 * project/session title block. Built-ins: model selector, tutor style,
 * context-panel toggle. Entries render compact inline controls.
 */
export const ChatToolbarActionsContract = defineSlot<ChatToolbarActionProps>({
  id: "chat.toolbar.actions",
  description:
    "Right-side chat toolbar controls. Props: { onToggleContextPanel?, contextPanelVisible?, onOpenProjectSettings? }.",
});

// ─── Settings ───────────────────────────────────────────────────────────────

export interface SettingsDraft {
  readonly fontSize: number;
  readonly systemPrompt: string;
  readonly maxTokens: number;
  readonly temperature: number;
  readonly safetyMode: string;
  readonly safetyMinTrust: number;
  readonly safetyMaxTotalBytes: number;
}

export interface SettingsSectionProps {
  /** Current draft values; persist with the page-level Save Changes button. */
  readonly draft: SettingsDraft;
  /** Patch the draft and mark the page dirty. */
  readonly updateDraft: (patch: Partial<SettingsDraft>) => void;
  /** Show a transient confirmation/error toast. */
  readonly showToast: (message: string) => void;
}

export interface SettingsSectionMeta {
  /** Tab label shown in the settings tab bar. */
  readonly label: string;
}

/**
 * Tab sections of the Settings page. The tab bar is generated from the
 * registered entries' `meta.label` and `order`. Built-ins: General, Chat,
 * Models, About. Sections render only while their tab is active.
 */
export const SettingsSectionsContract = defineSlot<
  SettingsSectionProps,
  SettingsSectionMeta
>({
  id: "settings.sections",
  description:
    "Settings tabs. Props: { draft, updateDraft, showToast }. Meta: { label }. Rendered only while active.",
});

// ─── Context panel ──────────────────────────────────────────────────────────

export interface ContextToolCall {
  readonly tool_name: string;
  readonly args: string;
  readonly call_id: string;
}

export interface ContextAttachment {
  readonly name: string;
  readonly sizeKb: number;
  readonly msgIndex: number;
}

export interface ContextMessageRow {
  readonly role: string;
  readonly preview: string;
  readonly tokens: number;
}

export interface ContextPanelSectionProps {
  readonly session: Session | null;
  readonly messageCount: number;
  readonly userCount: number;
  readonly assistantCount: number;
  readonly sessionDuration: string;
  readonly totalTokens: number;
  readonly promptTokens: number;
  readonly completionTokens: number;
  readonly reasoningTokens: number;
  readonly contextMax: number;
  readonly usagePct: number;
  readonly barColor: string;
  readonly promptRate: number;
  readonly completionRate: number;
  readonly sessionCost: number;
  readonly toolCalls: readonly ContextToolCall[];
  readonly attachments: readonly ContextAttachment[];
  readonly perMessage: readonly ContextMessageRow[];
}

/**
 * Sections of the right-side Context panel, rendered top to bottom inside the
 * scroll area. Entries with nothing to show return null.
 */
export const ContextPanelSectionsContract =
  defineSlot<ContextPanelSectionProps>({
    id: "context.panel.sections",
    description:
      "Sections of the right-side Context panel. Props: derived session/context stats; entries return null when empty.",
  });
