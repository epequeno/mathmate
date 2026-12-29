import { useState } from "react";
import { useChatStore } from "../../stores/chatStore";
import { useProjectStore } from "../../stores/projectStore";
import ModelSelector from "../ModelSelector";
import type { ChatToolbarActionProps } from "../../ui/contracts";

const TUTOR_STYLES = [
  { value: "socratic", label: "Socratic" },
  { value: "math-tutor", label: "Math Tutor" },
  { value: "explanation", label: "Explanation" },
  { value: "review", label: "Review" },
  { value: "olympiad", label: "Olympiad Coach" },
];

export function ModelToolbarAction() {
  const model = useChatStore((s) => s.model);
  const provider = useChatStore((s) => s.provider);
  const setModel = useChatStore((s) => s.setModel);
  const setProvider = useChatStore((s) => s.setProvider);
  const [showModelSelector, setShowModelSelector] = useState(false);

  const handleModelSelect = (prov: string, mod: string) => {
    setProvider(prov);
    setModel(mod);
    useChatStore.getState().updateSessionHeader({ provider: prov, model: mod });
  };

  return (
    <>
      <button
        onClick={() => setShowModelSelector(true)}
        style={{
          display: "flex",
          alignItems: "center",
          flexShrink: 0,
          borderRadius: 20,
          padding: "6px 12px",
          gap: 6,
          background: "var(--color-surface)",
          border: "1px solid var(--color-border)",
          cursor: "pointer",
          fontFamily: "inherit",
        }}
      >
        <span
          style={{
            width: 6,
            height: 6,
            borderRadius: "50%",
            background: model ? "var(--color-accent-light)" : "var(--color-text-tertiary)",
            flexShrink: 0,
          }}
        />
        <span style={{ fontSize: 12, fontWeight: 500, color: "var(--color-text-primary)" }}>
          {model ? model.split("/").pop() : "Select model"}
        </span>
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
          <path
            d="M2 3.5L5 6.5L8 3.5"
            stroke="var(--color-text-tertiary)"
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {showModelSelector && (
        <ModelSelector
          onClose={() => setShowModelSelector(false)}
          onSelect={handleModelSelect}
          currentProvider={provider}
          currentModel={model}
        />
      )}
    </>
  );
}

export function TutorStyleToolbarAction() {
  const currentProject = useProjectStore((s) => s.currentProject);
  const updateProject = useProjectStore((s) => s.updateProject);

  if (!currentProject) return null;

  const activeStyle = TUTOR_STYLES.find((s) => s.value === currentProject.tutor_style);
  const handleTutorStyleChange = async (style: string) => {
    await updateProject({ ...currentProject, tutor_style: style || undefined });
  };

  return (
    <select
      value={currentProject.tutor_style ?? ""}
      onChange={(e) => handleTutorStyleChange(e.target.value)}
      title={`Tutor style: ${activeStyle?.label ?? "not set"}`}
      style={{
        padding: "5px 8px",
        borderRadius: 6,
        border: "1px solid var(--color-border)",
        background: "var(--color-surface)",
        color: activeStyle ? "var(--color-text-primary)" : "var(--color-text-tertiary)",
        fontSize: 11,
        fontFamily: "inherit",
        cursor: "pointer",
        outline: "none",
        maxWidth: 130,
        fontWeight: activeStyle ? 500 : 400,
      }}
    >
      {!activeStyle && <option value="">Set style…</option>}
      {TUTOR_STYLES.map((s) => (
        <option key={s.value} value={s.value}>{s.label}</option>
      ))}
    </select>
  );
}

export function ContextPanelToolbarAction({
  onToggleContextPanel,
  contextPanelVisible,
}: ChatToolbarActionProps) {
  return (
    <button
      onClick={onToggleContextPanel}
      title="Toggle context panel (⌘⌥P)"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: 32,
        height: 32,
        borderRadius: 6,
        border: "none",
        background: contextPanelVisible ? "var(--color-accent-subtle)" : "transparent",
        color: contextPanelVisible
          ? "var(--color-accent-light)"
          : "var(--color-text-secondary)",
        cursor: "pointer",
        flexShrink: 0,
        transition: "background 0.1s, color 0.1s",
      }}
    >
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <rect x="2" y="2" width="12" height="12" rx="2" stroke="currentColor" strokeWidth="1.2" />
        <path d="M9 2v12" stroke="currentColor" strokeWidth="1.2" />
      </svg>
    </button>
  );
}
