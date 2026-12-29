import type { SettingsSectionProps } from "../../ui/contracts";
import { SettingRow, SettingsCard } from "./settingsUi";

const inputStyle = {
  width: 100,
  padding: "4px 8px",
  border: "1px solid var(--color-border)",
  borderRadius: 6,
  background: "var(--color-bg)",
  color: "var(--color-text-primary)",
  fontSize: 13,
  fontFamily: "inherit",
  outline: "none",
} as const;

export default function ChatSettingsSection({
  draft,
  updateDraft,
}: SettingsSectionProps) {
  return (
    <SettingsCard>
      <SettingRow label="System prompt">
        <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
          <textarea
            value={draft.systemPrompt}
            onChange={(e) => updateDraft({ systemPrompt: e.target.value })}
            rows={4}
            placeholder="Optional: add a custom instruction prefix..."
            style={{
              width: "100%",
              padding: "8px 10px",
              border: "1px solid var(--color-border)",
              borderRadius: 6,
              background: "var(--color-bg)",
              color: "var(--color-text-primary)",
              fontSize: 12,
              fontFamily: "'SF Mono', Menlo, monospace",
              resize: "vertical",
              outline: "none",
              lineHeight: 1.4,
            }}
          />
          <span style={{ fontSize: 11, color: "var(--color-text-tertiary)" }}>
            Prepended to the built-in math tutor instructions. Leave blank to use defaults.
          </span>
        </div>
      </SettingRow>
      <SettingRow label="Max tokens">
        <input
          type="number"
          value={draft.maxTokens}
          onChange={(e) => updateDraft({ maxTokens: Number(e.target.value) })}
          min={256}
          max={128000}
          step={256}
          style={inputStyle}
        />
      </SettingRow>
      <SettingRow label="Temperature" last>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <input
            type="range"
            min={0}
            max={200}
            step={1}
            value={Math.round(draft.temperature * 100)}
            onChange={(e) => updateDraft({ temperature: Number(e.target.value) / 100 })}
            style={{ flex: 1, maxWidth: 120 }}
          />
          <span style={{ fontSize: 13, color: "var(--color-text-secondary)", minWidth: 28 }}>
            {draft.temperature.toFixed(2)}
          </span>
        </div>
      </SettingRow>

      {/* Safety section */}
      <div style={{ padding: "12px 0 4px", fontSize: 11, fontWeight: 600, color: "var(--color-text-tertiary)", letterSpacing: "0.04em" }}>
        MEMORY SAFETY
      </div>
      <SettingRow label="Safety mode">
        <select
          value={draft.safetyMode}
          onChange={(e) => updateDraft({ safetyMode: e.target.value })}
          style={{
            padding: "4px 8px",
            border: "1px solid var(--color-border)",
            borderRadius: 6,
            background: "var(--color-bg)",
            color: "var(--color-text-primary)",
            fontSize: 13,
            outline: "none",
          }}
        >
          <option value="balanced">Balanced (redact + warn)</option>
          <option value="strict">Strict (reject all patterns)</option>
          <option value="off">Off (no scan)</option>
        </select>
      </SettingRow>
      <SettingRow label="Min trust threshold">
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={Math.round(draft.safetyMinTrust * 100)}
            onChange={(e) => updateDraft({ safetyMinTrust: Number(e.target.value) / 100 })}
            style={{ flex: 1, maxWidth: 120 }}
          />
          <span style={{ fontSize: 13, color: "var(--color-text-secondary)", minWidth: 36 }}>
            {draft.safetyMinTrust.toFixed(2)}
          </span>
        </div>
      </SettingRow>
      <SettingRow label="Max memory bytes" last>
        <input
          type="number"
          value={draft.safetyMaxTotalBytes}
          onChange={(e) => updateDraft({ safetyMaxTotalBytes: Number(e.target.value) })}
          min={1024}
          max={65536}
          step={1024}
          style={inputStyle}
        />
      </SettingRow>
    </SettingsCard>
  );
}
