import { SettingsCard } from "./settingsUi";

export default function AboutSettingsSection() {
  return (
    <SettingsCard>
      <div style={{ textAlign: "center", padding: "16px 0" }}>
        <h3
          style={{
            fontSize: 20,
            fontWeight: 700,
            color: "var(--color-text-primary)",
            marginBottom: 4,
          }}
        >
          MathMate
        </h3>
        <p style={{ fontSize: 14, color: "var(--color-text-secondary)", marginBottom: 2 }}>
          v2.0.0
        </p>
        <p
          style={{
            fontSize: 12,
            color: "var(--color-text-tertiary)",
            marginBottom: 16,
          }}
        >
          Built with Tauri v2 + React + Rust
        </p>
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            gap: 12,
            fontSize: 12,
          }}
        >
          <span style={{ color: "var(--color-text-secondary)" }}>
            <strong style={{ color: "var(--color-text-primary)" }}>~3,050</strong> TS/React
          </span>
          <span style={{ color: "var(--color-text-secondary)" }}>
            <strong style={{ color: "var(--color-text-primary)" }}>~1,300</strong> Rust
          </span>
          <span style={{ color: "var(--color-text-secondary)" }}>
            <strong style={{ color: "var(--color-text-primary)" }}>30</strong> Tauri commands
          </span>
        </div>
        <p
          style={{
            fontSize: 11,
            color: "var(--color-text-tertiary)",
            marginTop: 16,
          }}
        >
          macOS desktop app for AI-powered math tutoring
        </p>
      </div>
    </SettingsCard>
  );
}
