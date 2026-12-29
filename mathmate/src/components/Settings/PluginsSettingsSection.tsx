import { SettingsCard } from "./settingsUi";
import { pluginHost, usePluginSnapshot, type PluginRecord } from "../../ui/pluginHost";

function PluginRow({ record, last }: { record: PluginRecord; last: boolean }) {
  const active = record.status === "active";
  const statusLabel =
    record.status === "active" ? "Enabled" : record.status === "disabled" ? "Disabled" : "Error";
  const badgeColor = active
    ? "#34C759"
    : record.status === "error"
      ? "var(--color-red)"
      : "var(--color-text-tertiary)";

  return (
    <div
      style={{
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: 16,
        padding: "10px 0",
        borderBottom: last ? "none" : "1px solid var(--color-border)",
      }}
    >
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: "var(--color-text-primary)" }}>
            {record.name}
          </span>
          <code style={{ fontSize: 10, color: "var(--color-text-tertiary)" }}>{record.id}</code>
          {record.version && (
            <span style={{ fontSize: 10, color: "var(--color-text-tertiary)" }}>
              v{record.version}
            </span>
          )}
          {record.source === "builtin" && (
            <span
              style={{
                fontSize: 10,
                padding: "1px 6px",
                borderRadius: 8,
                background: "var(--color-surface)",
                color: "var(--color-text-secondary)",
              }}
            >
              Built-in
            </span>
          )}
        </div>
        {record.description && (
          <p style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 3, lineHeight: 1.4 }}>
            {record.description}
          </p>
        )}
        {record.sourcePath && (
          <code style={{ fontSize: 10, color: "var(--color-text-tertiary)" }}>
            src/ui/{record.sourcePath}
          </code>
        )}
        {record.error && (
          <p style={{ fontSize: 11, color: "var(--color-red)", marginTop: 4 }}>
            {record.error}
          </p>
        )}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0, paddingTop: 2 }}>
        {record.canRetry && record.status === "error" && (
          <button
            onClick={() => void pluginHost.retry(record.id)}
            style={{
              padding: "3px 9px",
              border: "1px solid var(--color-border)",
              borderRadius: "var(--radius-button)",
              background: "transparent",
              color: "var(--color-text-secondary)",
              fontSize: 11,
              fontFamily: "inherit",
              cursor: "pointer",
            }}
          >
            Retry
          </button>
        )}

        {record.canToggle ? (
          <>
            <span style={{ fontSize: 11, color: badgeColor, minWidth: 48, textAlign: "right" }}>
              {statusLabel}
            </span>
            <button
              role="switch"
              aria-checked={active}
              aria-label={`Enable ${record.name}`}
              onClick={() => void pluginHost.setEnabled(record.id, !active)}
              style={{
                width: 34,
                height: 18,
                borderRadius: 9,
                border: "none",
                padding: 0,
                cursor: "pointer",
                background: active ? "var(--color-accent)" : "var(--color-border)",
                position: "relative",
                transition: "background 0.15s",
                flexShrink: 0,
              }}
            >
              <span
                style={{
                  position: "absolute",
                  top: 2,
                  left: active ? 18 : 2,
                  width: 14,
                  height: 14,
                  borderRadius: "50%",
                  background: "#fff",
                  transition: "left 0.15s",
                }}
              />
            </button>
          </>
        ) : (
          <span style={{ fontSize: 11, color: badgeColor }}>{statusLabel}</span>
        )}
      </div>
    </div>
  );
}

export default function PluginsSettingsSection() {
  const { loading, records } = usePluginSnapshot();
  const active = records.filter((record) => record.status === "active").length;
  const disabled = records.filter((record) => record.status === "disabled").length;
  const errors = records.filter((record) => record.status === "error").length;

  return (
    <div>
      <SettingsCard style={{ marginBottom: 8 }}>
        <p style={{ fontSize: 12, color: "var(--color-text-secondary)", lineHeight: 1.5 }}>
          UI plugins extend MathMate through the extension registry (component tokens and
          named slots). Contributions are modules in{" "}
          <code style={{ fontSize: 11 }}>src/ui/contributions/</code> that default-export a
          plugin; toggling one off removes its UI immediately, and toggles are remembered.
        </p>
        <p style={{ fontSize: 11, color: "var(--color-text-tertiary)", marginTop: 6 }}>
          {active} enabled · {disabled} disabled
          {errors > 0 ? ` · ${errors} failed` : ""}
          {loading ? " · loading contributions…" : ""}
        </p>
      </SettingsCard>

      <SettingsCard>
        {records.length === 0 ? (
          <p style={{ fontSize: 12, color: "var(--color-text-tertiary)" }}>
            No plugins registered yet.
          </p>
        ) : (
          records.map((record, index) => (
            <PluginRow key={record.id} record={record} last={index === records.length - 1} />
          ))
        )}
      </SettingsCard>
    </div>
  );
}
