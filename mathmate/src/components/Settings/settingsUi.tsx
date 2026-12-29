import type { ComponentType, CSSProperties, ReactNode } from "react";
import { Monitor, Sun, Moon } from "lucide-react";

export function SettingsCard({
  children,
  style,
}: {
  children: ReactNode;
  style?: CSSProperties;
}) {
  return (
    <div
      style={{
        background: "var(--color-bg-elevated)",
        borderRadius: "var(--radius-card)",
        padding: 12,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export function SettingRow({
  label,
  children,
  last,
}: {
  label: string;
  children: ReactNode;
  last?: boolean;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: 16,
        padding: "8px 0",
        borderBottom: last ? "none" : "1px solid var(--color-border)",
      }}
    >
      <span
        style={{
          fontSize: 13,
          fontWeight: 500,
          color: "var(--color-text-primary)",
          minWidth: 120,
          flexShrink: 0,
        }}
      >
        {label}
      </span>
      <div style={{ flex: 1, maxWidth: 400 }}>{children}</div>
    </div>
  );
}

export type ThemeOption = "system" | "light" | "dark";

const THEME_OPTIONS: {
  value: ThemeOption;
  label: string;
  Icon: ComponentType<{ size: number }>;
}[] = [
  { value: "system", label: "System", Icon: Monitor },
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
];

export function ThemeToggle({
  value,
  onChange,
}: {
  value: ThemeOption;
  onChange: (v: ThemeOption) => void;
}) {
  return (
    <div
      style={{
        display: "inline-flex",
        gap: 0,
        border: "1px solid var(--color-border)",
        borderRadius: 8,
        overflow: "hidden",
        background: "var(--color-surface)",
      }}
    >
      {THEME_OPTIONS.map(({ value: opt, label, Icon }, i) => {
        const active = value === opt;
        return (
          <button
            key={opt}
            onClick={() => onChange(opt)}
            title={label}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 5,
              padding: "5px 12px",
              border: "none",
              borderLeft: i > 0 ? "1px solid var(--color-border)" : "none",
              background: active ? "var(--color-accent)" : "transparent",
              color: active ? "#fff" : "var(--color-text-secondary)",
              fontWeight: active ? 600 : 400,
              cursor: "pointer",
              fontSize: 12,
              fontFamily: "inherit",
              transition: "background 0.12s, color 0.12s",
            }}
          >
            <Icon size={13} />
            {label}
          </button>
        );
      })}
    </div>
  );
}

export const toastStyle: CSSProperties = {
  position: "fixed",
  bottom: 24,
  left: "50%",
  transform: "translateX(-50%)",
  background: "var(--color-text-primary)",
  color: "var(--color-bg)",
  padding: "8px 20px",
  borderRadius: "var(--radius-button)",
  fontSize: 13,
  fontWeight: 500,
  zIndex: 200,
  boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
  pointerEvents: "none",
};
