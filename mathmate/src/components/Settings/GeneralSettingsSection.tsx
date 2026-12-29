import { useConfigStore } from "../../stores/configStore";
import type { SettingsSectionProps } from "../../ui/contracts";
import { SettingRow, SettingsCard, ThemeToggle } from "./settingsUi";

export default function GeneralSettingsSection({
  draft,
  updateDraft,
}: SettingsSectionProps) {
  const timelineEnabled = useConfigStore((s) => s.timelineEnabled);
  const setTimelineEnabled = useConfigStore((s) => s.setTimelineEnabled);
  const theme = useConfigStore((s) => s.theme);
  const setTheme = useConfigStore((s) => s.setTheme);

  return (
    <SettingsCard>
      <SettingRow label="Font size">
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <input
            type="range"
            min={13}
            max={21}
            step={1}
            value={draft.fontSize}
            onChange={(e) => updateDraft({ fontSize: Number(e.target.value) })}
            style={{ flex: 1, maxWidth: 120 }}
          />
          <span style={{ fontSize: 13, color: "var(--color-text-secondary)", minWidth: 28 }}>
            {draft.fontSize}px
          </span>
        </div>
      </SettingRow>
      <SettingRow label="Theme">
        <ThemeToggle value={theme} onChange={setTheme} />
      </SettingRow>
      <SettingRow label="Timeline UI">
        <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
          <input
            type="checkbox"
            checked={timelineEnabled}
            onChange={(e) => setTimelineEnabled(e.target.checked)}
          />
          <span style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>
            {timelineEnabled ? "On" : "Off"}
          </span>
        </label>
      </SettingRow>
      <SettingRow label="Config path" last>
        <code
          style={{
            fontSize: 11,
            color: "var(--color-text-tertiary)",
            wordBreak: "break-all",
          }}
        >
          ~/.mathmate/
        </code>
      </SettingRow>
    </SettingsCard>
  );
}
