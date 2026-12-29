import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Config } from "../../lib/api";
import { useChatStore } from "../../stores/chatStore";
import { useConfigStore, type ProviderConfig } from "../../stores/configStore";
import type { SettingsSectionProps } from "../../ui/contracts";
import { SettingsCard } from "./settingsUi";

export default function ModelsSettingsSection({ showToast }: SettingsSectionProps) {
  const configError = useConfigStore((s) => s.error);
  const loadConfig = useConfigStore((s) => s.loadConfig);
  const chatStoreModel = useChatStore((s) => s.model);
  const [allProviders, setAllProviders] = useState<ProviderConfig[]>([]);
  const [apiKeyInputs, setApiKeyInputs] = useState<Record<string, string>>({});
  const [savingKeys, setSavingKeys] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const loadAll = async () => {
      try {
        const config = await Config.getModels();
        setAllProviders(config.providers);
        const keyMap: Record<string, string> = {};
        for (const p of config.providers) {
          keyMap[p.name] = p.stored_api_key ?? "";
        }
        setApiKeyInputs(keyMap);
      } catch {}
    };
    loadAll();
  }, []);

  return (
    <div>
      {configError && (
        <div
          style={{
            padding: "8px 12px",
            background: "var(--color-error-bg)",
            color: "var(--color-red)",
            borderRadius: "var(--radius-button)",
            fontSize: 12,
            marginBottom: 12,
          }}
        >
          <AlertTriangle size={14} style={{ marginRight: 4, verticalAlign: "middle" }} /> Config error: {configError}
        </div>
      )}
      {allProviders.length === 0 && !configError ? (
        <SettingsCard>
          <p style={{ fontSize: 13, color: "var(--color-text-tertiary)" }}>
            No providers configured. Create a <code>~/.mathmate/models.json</code> file.
          </p>
        </SettingsCard>
      ) : (
        allProviders.map((p) => (
          <SettingsCard key={p.name} style={{ marginBottom: 8 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 8,
              }}
            >
              <span style={{ fontSize: 14, fontWeight: 600, color: "var(--color-text-primary)" }}>
                {p.name}
              </span>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span
                  style={{
                    fontSize: 11,
                    padding: "2px 8px",
                    borderRadius: 10,
                    background: p.enabled ? "rgba(52,199,89,0.15)" : "var(--color-surface)",
                    color: p.enabled ? "#34C759" : "var(--color-text-tertiary)",
                  }}
                >
                  {p.enabled ? "Enabled" : "Disabled"}
                </span>
                <span style={{ fontSize: 11, color: "var(--color-text-tertiary)" }}>
                  {p.models.length} models
                </span>
              </div>
            </div>

            {/* API Key */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                marginBottom: 4,
              }}
            >
              <span style={{ fontSize: 12, color: "var(--color-text-secondary)", minWidth: 68 }}>
                API key
              </span>
              <input
                key={p.name}
                type="password"
                defaultValue={p.stored_api_key ?? ""}
                onChange={(e) =>
                  setApiKeyInputs((prev) => ({ ...prev, [p.name]: e.target.value }))
                }
                placeholder="Set key or leave blank to use env var"
                style={{
                  flex: 1,
                  padding: "4px 8px",
                  border: "1px solid var(--color-border)",
                  borderRadius: 6,
                  background: "var(--color-bg)",
                  color: "var(--color-text-primary)",
                  fontSize: 12,
                  fontFamily: "'SF Mono', Menlo, monospace",
                  outline: "none",
                }}
              />
              <button
                onClick={async () => {
                  setSavingKeys((prev) => ({ ...prev, [p.name]: true }));
                  try {
                    const key = apiKeyInputs[p.name]?.trim() || null;
                    await Config.setProviderKey(p.name, key);
                    showToast(`${p.name} API key ${key ? "saved" : "cleared"}`);
                    const config = await Config.getModels();
                    setAllProviders(config.providers);
                    await loadConfig();
                  } catch (err) {
                    showToast(`Failed: ${err}`);
                  } finally {
                    setSavingKeys((prev) => ({ ...prev, [p.name]: false }));
                  }
                }}
                disabled={savingKeys[p.name]}
                style={{
                  padding: "4px 12px",
                  background: savingKeys[p.name] ? "var(--color-surface)" : "var(--color-accent)",
                  color: "#fff",
                  border: "none",
                  borderRadius: "var(--radius-button)",
                  cursor: savingKeys[p.name] ? "default" : "pointer",
                  fontSize: 11,
                  fontWeight: 600,
                  fontFamily: "inherit",
                  flexShrink: 0,
                }}
              >
                {savingKeys[p.name] ? "Saving…" : "Save"}
              </button>
            </div>
            <p style={{ fontSize: 11, color: "var(--color-text-tertiary)", marginLeft: 76, marginTop: 2 }}>
              {p.stored_api_key
                ? <><CheckCircle2 size={12} style={{ marginRight: 4, verticalAlign: "middle" }} />Key is set (overrides env var)</>
                : `No stored key — falls back to ${p.env_key ?? p.name.toUpperCase() + "_API_KEY"} env var`}
            </p>

            <p style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 8 }}>
              Endpoint: <code style={{ fontSize: 11 }}>{p.base_url}</code>
            </p>
            <p style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 2 }}>
              Default: <code style={{ fontSize: 11 }}>{p.default_model}</code>
            </p>
            {chatStoreModel && p.models.includes(chatStoreModel) && (
              <p
                style={{
                  fontSize: 11,
                  color: "var(--color-accent)",
                  fontWeight: 500,
                  marginTop: 4,
                }}
              >
                ← Currently active
              </p>
            )}
          </SettingsCard>
        ))
      )}
      {allProviders.length > 0 && (
        <p
          style={{
            fontSize: 11,
            color: "var(--color-text-tertiary)",
            marginTop: 8,
          }}
        >
          Use the model selector in the chat toolbar to switch models.
        </p>
      )}
    </div>
  );
}
