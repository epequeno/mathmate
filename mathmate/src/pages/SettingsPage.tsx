import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  Monitor,
  Moon,
  RefreshCw,
  Sun,
} from "lucide-react";
import { Config, Files } from "../lib/api";
import { updateAppConfig, updateUiConfig } from "../lib/configPersistence";
import { useConfigStore, type AppConfig, type ProviderConfig } from "../stores/configStore";
import { pluginHost, usePluginSnapshot, type PluginRecord } from "../ui/pluginHost";

type SettingsTab = "General" | "Tutor" | "Models" | "Plugins" | "About";

const NAV_ITEMS: { id: SettingsTab; title: string; desc: string }[] = [
  { id: "General", title: "General", desc: "Appearance, reading defaults, local files" },
  { id: "Tutor", title: "Tutor", desc: "Teaching style, hints, reasoning, study history" },
  { id: "Models", title: "Models", desc: "Providers, API keys, default model" },
  { id: "Plugins", title: "Plugins", desc: "Student-visible additions" },
  { id: "About", title: "About", desc: "Privacy, version, credits" },
];

interface ReadingDeskPrefs {
  approach: "Guided" | "Balanced" | "Direct";
  depth: "Concise" | "Standard" | "Thorough";
  revealOneHint: boolean;
  hintsAfterAttempt: boolean;
  showReasoning: boolean;
  useRecentContext: boolean;
  practiceMode: "Attempt first" | "Explain first";
  notesPolicy: "Ask each time" | "Never" | "Always";
  saveHistory: boolean;
  defaultZoom: "Fit width" | "Fit page" | "100%";
  pdfDarkTreatment: boolean;
}

const DEFAULT_PREFS: ReadingDeskPrefs = {
  approach: "Guided",
  depth: "Standard",
  revealOneHint: true,
  hintsAfterAttempt: true,
  showReasoning: true,
  useRecentContext: true,
  practiceMode: "Attempt first",
  notesPolicy: "Ask each time",
  saveHistory: true,
  defaultZoom: "Fit width",
  pdfDarkTreatment: true,
};

function prefsFromConfig(config: AppConfig | null): ReadingDeskPrefs {
  const stored = config?.ui?.reading_desk;
  if (!stored) return DEFAULT_PREFS;
  return {
    approach: (stored.approach as ReadingDeskPrefs["approach"]) ?? DEFAULT_PREFS.approach,
    depth: (stored.depth as ReadingDeskPrefs["depth"]) ?? DEFAULT_PREFS.depth,
    revealOneHint: stored.reveal_one_hint ?? DEFAULT_PREFS.revealOneHint,
    hintsAfterAttempt: stored.hints_after_attempt ?? DEFAULT_PREFS.hintsAfterAttempt,
    showReasoning: stored.show_reasoning ?? DEFAULT_PREFS.showReasoning,
    useRecentContext: stored.use_recent_context ?? DEFAULT_PREFS.useRecentContext,
    practiceMode: (stored.practice_mode as ReadingDeskPrefs["practiceMode"]) ?? DEFAULT_PREFS.practiceMode,
    notesPolicy: (stored.notes_policy as ReadingDeskPrefs["notesPolicy"]) ?? DEFAULT_PREFS.notesPolicy,
    saveHistory: stored.save_history ?? DEFAULT_PREFS.saveHistory,
    defaultZoom: (stored.default_zoom as ReadingDeskPrefs["defaultZoom"]) ?? DEFAULT_PREFS.defaultZoom,
    pdfDarkTreatment: stored.pdf_dark_treatment ?? DEFAULT_PREFS.pdfDarkTreatment,
  };
}

function Toggle({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={`toggle${on ? " on" : ""}`} onClick={onClick}>
      <span className="toggle-knob" />
    </button>
  );
}

function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="segmented">
      {options.map((option) => (
        <button
          key={option}
          type="button"
          className={`segmented-option${value === option ? " active" : ""}`}
          onClick={() => onChange(option)}
        >
          {option}
        </button>
      ))}
    </div>
  );
}

function AdvancedRow({
  label,
  caption,
  children,
}: {
  label: string;
  caption?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="setting-row">
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="setting-label">{label}</div>
        {caption && <div className="setting-caption">{caption}</div>}
      </div>
      <div className="setting-control">{children}</div>
    </div>
  );
}

function friendlyPluginEffect(record: PluginRecord): string {
  const id = record.id.toLowerCase();
  if (id.includes("example") || id.includes("widget")) {
    return "Adds a weekly session count to the Desk and a Copy LaTeX action on answers. It does not track mastery, streaks or scores.";
  }
  return record.description || "Adds optional study controls to the workspace.";
}

export default function SettingsPage() {
  const navigate = useNavigate();
  const theme = useConfigStore((s) => s.theme);
  const setTheme = useConfigStore((s) => s.setTheme);
  const appConfig = useConfigStore((s) => s.appConfig);
  const loadConfig = useConfigStore((s) => s.loadConfig);
  const modelCatalog = useConfigStore((s) => s.modelCatalog);
  const fetchModelCatalog = useConfigStore((s) => s.fetchModelCatalog);
  const modelCatalogLoading = useConfigStore((s) => s.modelCatalogLoading);
  const [tab, setTab] = useState<SettingsTab>("General");
  const [prefs, setPrefs] = useState<ReadingDeskPrefs>(() => prefsFromConfig(appConfig));
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  const [fontSize, setFontSize] = useState(appConfig?.ui?.font_size ?? 15);
  const [systemPrompt, setSystemPrompt] = useState(appConfig?.chat?.system_prompt ?? "");
  const [maxTokens, setMaxTokens] = useState(appConfig?.chat?.max_tokens ?? 4096);
  const [temperature, setTemperature] = useState(appConfig?.chat?.temperature ?? 0.7);
  const [safetyMode, setSafetyMode] = useState(appConfig?.chat?.safety_mode ?? "balanced");
  const [safetyMinTrust, setSafetyMinTrust] = useState(appConfig?.chat?.safety_min_trust ?? 0.3);
  const [safetyMaxBytes, setSafetyMaxBytes] = useState(appConfig?.chat?.safety_max_total_bytes ?? 8192);

  const [providers, setProviders] = useState<ProviderConfig[]>([]);
  const [keyInput, setKeyInput] = useState("");
  const [keySaving, setKeySaving] = useState(false);
  const [keyError, setKeyError] = useState<string | null>(null);
  const [keySaved, setKeySaved] = useState(false);
  const [providerError, setProviderError] = useState<string | null>(null);

  const { records: pluginRecords, loading: pluginsLoading } = usePluginSnapshot();
  const optionalPlugins = pluginRecords.filter((record) => record.id !== "mathmate.core");

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  useEffect(() => {
    if (appConfig?.ui?.font_size != null) setFontSize(appConfig.ui.font_size);
  }, [appConfig?.ui?.font_size]);

  useEffect(() => {
    if (appConfig?.ui?.reading_desk) setPrefs(prefsFromConfig(appConfig));
  }, [appConfig?.ui?.reading_desk]);

  useEffect(() => {
    const chat = appConfig?.chat;
    if (!chat) return;
    if (systemPrompt === "" && chat.system_prompt) setSystemPrompt(chat.system_prompt);
    if (chat.max_tokens != null) setMaxTokens(chat.max_tokens);
    if (chat.temperature != null) setTemperature(chat.temperature);
    if (chat.safety_mode) setSafetyMode(chat.safety_mode);
    if (chat.safety_min_trust != null) setSafetyMinTrust(chat.safety_min_trust);
    if (chat.safety_max_total_bytes != null) setSafetyMaxBytes(chat.safety_max_total_bytes);
    // only hydrate once when config arrives
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appConfig?.chat?.system_prompt]);

  useEffect(() => {
    let cancelled = false;
    Config.getModels()
      .then((cfg) => {
        if (cancelled) return;
        setProviders(cfg.providers);
        const primary = cfg.providers.find((p) => p.enabled) ?? cfg.providers[0];
        setKeyInput(primary?.stored_api_key ?? "");
      })
      .catch((err) => {
        if (!cancelled) setProviderError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    };
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const updatePrefs = useCallback((patch: Partial<ReadingDeskPrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      void updateUiConfig({
        reading_desk: {
          approach: next.approach,
          depth: next.depth,
          reveal_one_hint: next.revealOneHint,
          hints_after_attempt: next.hintsAfterAttempt,
          show_reasoning: next.showReasoning,
          use_recent_context: next.useRecentContext,
          practice_mode: next.practiceMode,
          notes_policy: next.notesPolicy,
          save_history: next.saveHistory,
          default_zoom: next.defaultZoom,
          pdf_dark_treatment: next.pdfDarkTreatment,
        },
      })
        .then((config) => useConfigStore.setState({ appConfig: config }))
        .catch((err) => console.error("[settings] failed to save reading preferences:", err));
      return next;
    });
  }, []);

  const persistFontSize = useCallback(
    (value: number) => {
      setFontSize(value);
      document.documentElement.style.setProperty("--font-size-body", `${value}px`);
      const timer = window.setTimeout(() => {
        void updateUiConfig({ font_size: value }).then((next) => {
          useConfigStore.setState({ appConfig: next });
        });
      }, 250);
      return () => window.clearTimeout(timer);
    },
    [],
  );

  const persistChat = useCallback(
    async (patch: Partial<NonNullable<AppConfig["chat"]>>) => {
      try {
        const next = await updateAppConfig((current) => ({
          ...current,
          chat: {
            ...(current.chat ?? {}),
            ...patch,
          },
        }));
        useConfigStore.setState({ appConfig: next });
        showToast("Settings saved");
      } catch (err) {
        showToast(`Failed to save: ${err instanceof Error ? err.message : String(err)}`);
      }
    },
    [showToast],
  );

  const primaryProvider = providers.find((p) => p.enabled) ?? providers[0] ?? null;

  const handleSaveKey = useCallback(async () => {
    if (!primaryProvider || keySaving) return;
    setKeySaving(true);
    setKeyError(null);
    setKeySaved(false);
    try {
      const trimmed = keyInput.trim();
      await Config.setProviderKey(primaryProvider.name, trimmed ? trimmed : null);
      const cfg = await Config.getModels();
      setProviders(cfg.providers);
      setKeySaved(true);
      showToast(`${primaryProvider.name} API key saved`);
    } catch (err) {
      setKeyError(
        `Couldn’t save key — ${err instanceof Error ? err.message : String(err)}. Nothing was written. Your key is still in this field; make the file writable or choose another location, then retry.`,
      );
    } finally {
      setKeySaving(false);
    }
  }, [primaryProvider, keyInput, keySaving, showToast]);

  const handleRevealConfig = useCallback(async () => {
    try {
      await Files.openPath("~/.mathmate/config.json", undefined, false);
    } catch {
      showToast("Config file lives at ~/.mathmate/config.json");
    }
  }, [showToast]);

  const headerRight =
    tab === "Models"
      ? "Preferences save automatically · API keys need Save key"
      : "Changes save automatically";

  return (
    <div className="settings-page">
      <div className="settings-header">
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button type="button" className="btn btn-ghost" style={{ color: "var(--color-ink)", paddingInline: 6 }} onClick={() => navigate("/desk")}>
            <ChevronLeft size={16} />
            Back
          </button>
          <span style={{ width: 1, height: 18, background: "var(--color-border)" }} />
          <span style={{ fontFamily: "var(--font-display)", fontSize: 20, fontWeight: 500 }}>Settings</span>
        </div>
        <span className="field-caption">{headerRight}</span>
      </div>

      <div className="settings-body">
        <nav className="settings-nav" aria-label="Settings sections">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`settings-nav-item${tab === item.id ? " active" : ""}`}
              onClick={() => setTab(item.id)}
            >
              <span className="settings-nav-dot" />
              <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
                <span className="settings-nav-title">{item.title}</span>
                <span className="settings-nav-desc">{item.desc}</span>
              </span>
            </button>
          ))}
        </nav>

        <section className="settings-card">
          {tab === "General" && (
            <>
              <div>
                <h1 className="settings-title">General</h1>
                <p className="setting-caption" style={{ paddingTop: 4 }}>
                  Appearance, reading defaults and local files.
                </p>
              </div>
              <div className="settings-section">
                <div className="settings-section-title">Appearance</div>
                <AdvancedRow label="Theme" caption="System follows your desktop.">
                  <Segmented
                    options={["System", "Light", "Dark"] as const}
                    value={theme === "system" ? "System" : theme === "light" ? "Light" : "Dark"}
                    onChange={(value) => setTheme(value.toLowerCase() as "system" | "light" | "dark")}
                  />
                </AdvancedRow>
                <AdvancedRow label="Text size" caption="Scale labels and controls; PDF pages keep their own type.">
                  <div className="slider-row">
                    <input
                      className="slider"
                      type="range"
                      min={13}
                      max={21}
                      step={1}
                      value={fontSize}
                      onChange={(e) => persistFontSize(Number(e.target.value))}
                    />
                    <span className="slider-value">{fontSize}px</span>
                  </div>
                </AdvancedRow>
              </div>
              <div className="divider" />
              <div className="settings-section">
                <div className="settings-section-title">Reading</div>
                <AdvancedRow label="Default zoom" caption="How PDF pages open in the reading desk.">
                  <Segmented
                    options={["Fit width", "Fit page", "100%"] as const}
                    value={prefs.defaultZoom}
                    onChange={(value) => updatePrefs({ defaultZoom: value })}
                  />
                </AdvancedRow>
                <AdvancedRow label="PDF dark treatment" caption="Invert page and ink colors for low light. Original PDF typography is unchanged.">
                  <Toggle
                    on={prefs.pdfDarkTreatment}
                    label="PDF dark treatment"
                    onClick={() => updatePrefs({ pdfDarkTreatment: !prefs.pdfDarkTreatment })}
                  />
                </AdvancedRow>
              </div>
              <div className="divider" />
              <div className="settings-section">
                <div className="settings-section-title">Configuration</div>
                <AdvancedRow label="Config file" caption="All preferences and plugin toggles live here.">
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span className="muted-box" style={{ height: 34, display: "inline-flex", alignItems: "center", paddingInline: 10, fontSize: 13 }}>
                      ~/.mathmate/config.json
                    </span>
                    <button type="button" className="btn btn-secondary" onClick={() => void handleRevealConfig()}>
                      Reveal
                    </button>
                  </div>
                </AdvancedRow>
              </div>
            </>
          )}

          {tab === "Tutor" && (
            <>
              <div>
                <h1 className="settings-title">Tutor</h1>
                <p className="setting-caption" style={{ paddingTop: 4 }}>
                  How the tutor teaches, hints and remembers. These preferences save automatically.
                </p>
              </div>

              <div className="settings-section">
                <div className="settings-section-title">Teaching style</div>
                <AdvancedRow label="Default approach" caption="Guided gives a hint before a full explanation; Direct explains first.">
                  <Segmented
                    options={["Guided", "Balanced", "Direct"] as const}
                    value={prefs.approach}
                    onChange={(value) => updatePrefs({ approach: value })}
                  />
                </AdvancedRow>
                <AdvancedRow label="Explanation depth" caption="How much detail a standard answer includes.">
                  <Segmented
                    options={["Concise", "Standard", "Thorough"] as const}
                    value={prefs.depth}
                    onChange={(value) => updatePrefs({ depth: value })}
                  />
                </AdvancedRow>
              </div>
              <div className="divider" />

              <div className="settings-section">
                <div className="settings-section-title">Hints and reasoning</div>
                <AdvancedRow label="Reveal one hint step at a time" caption="Keep later hints collapsed until the student asks for the next step.">
                  <Toggle on={prefs.revealOneHint} label="Reveal one hint step at a time" onClick={() => updatePrefs({ revealOneHint: !prefs.revealOneHint })} />
                </AdvancedRow>
                <AdvancedRow label="Unlock hints after a first attempt" caption="“I don’t know where to start” still counts as an attempt.">
                  <Toggle on={prefs.hintsAfterAttempt} label="Unlock hints after a first attempt" onClick={() => updatePrefs({ hintsAfterAttempt: !prefs.hintsAfterAttempt })} />
                </AdvancedRow>
                <AdvancedRow label="Show reasoning before the answer" caption="Reasoning traces stay plain text, separate from rendered answer math.">
                  <Toggle on={prefs.showReasoning} label="Show reasoning before the answer" onClick={() => updatePrefs({ showReasoning: !prefs.showReasoning })} />
                </AdvancedRow>
              </div>
              <div className="divider" />

              <div className="settings-section">
                <div className="settings-section-title">Study history</div>
                <AdvancedRow label="Use recent context on Desk" caption="Summarize where you left off from pages, threads and attempts.">
                  <Toggle on={prefs.useRecentContext} label="Use recent context on Desk" onClick={() => updatePrefs({ useRecentContext: !prefs.useRecentContext })} />
                </AdvancedRow>
                <AdvancedRow label="Default practice mode" caption="Attempt first keeps Check my work ahead of I solved it.">
                  <select className="select" style={{ width: 170, height: 34 }} value={prefs.practiceMode} onChange={(e) => updatePrefs({ practiceMode: e.target.value as ReadingDeskPrefs["practiceMode"] })}>
                    <option>Attempt first</option>
                    <option>Explain first</option>
                  </select>
                </AdvancedRow>
                <AdvancedRow label="Read vault notes automatically" caption="Ask each time keeps browsing separate from sending content to a provider.">
                  <select className="select" style={{ width: 170, height: 34 }} value={prefs.notesPolicy} onChange={(e) => updatePrefs({ notesPolicy: e.target.value as ReadingDeskPrefs["notesPolicy"] })}>
                    <option>Ask each time</option>
                    <option>Never</option>
                    <option>Always</option>
                  </select>
                </AdvancedRow>
                <AdvancedRow label="Save study history on this device" caption="Reading progress, attempts and conversation threads stay local.">
                  <Toggle on={prefs.saveHistory} label="Save study history on this device" onClick={() => updatePrefs({ saveHistory: !prefs.saveHistory })} />
                </AdvancedRow>
              </div>
              <div className="divider" />

              <div className="settings-section">
                <button
                  type="button"
                  className="setting-row"
                  style={{ border: 0, background: "transparent", textAlign: "left", width: "100%", padding: 0 }}
                  onClick={() => setAdvancedOpen((v) => !v)}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flex: 1 }}>
                    {advancedOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                    <span className="setting-label">Advanced</span>
                    <span className="setting-caption">System prompt, sampling, token and memory limits</span>
                  </div>
                  <span className="link">{advancedOpen ? "Hide" : "Show"}</span>
                </button>
                {advancedOpen && (
                  <div style={{ paddingTop: 8, display: "flex", flexDirection: "column", gap: 8 }}>
                    <div>
                      <div className="setting-label">System prompt</div>
                      <div className="setting-caption" style={{ paddingBottom: 6 }}>
                        Optional prefix, prepended to the built-in tutor instructions. Leave blank to use defaults.
                      </div>
                      <textarea
                        className="textarea"
                        rows={3}
                        placeholder="Optional: add a custom instruction prefix…"
                        value={systemPrompt}
                        onChange={(e) => setSystemPrompt(e.target.value)}
                        onBlur={() => void persistChat({ system_prompt: systemPrompt })}
                      />
                    </div>
                    <AdvancedRow label="Max tokens" caption="Upper bound for a tutor reply.">
                      <input
                        className="input settings-input-sm"
                        type="number"
                        min={256}
                        max={128000}
                        step={256}
                        value={maxTokens}
                        onChange={(e) => setMaxTokens(Number(e.target.value))}
                        onBlur={() => void persistChat({ max_tokens: maxTokens })}
                      />
                    </AdvancedRow>
                    <AdvancedRow label="Temperature" caption="Lower is more precise; higher is more exploratory.">
                      <div className="slider-row">
                        <input
                          className="slider"
                          type="range"
                          min={0}
                          max={2}
                          step={0.01}
                          value={temperature}
                          onChange={(e) => setTemperature(Number(e.target.value))}
                          onPointerUp={() => void persistChat({ temperature })}
                          onKeyUp={() => void persistChat({ temperature })}
                        />
                        <span className="slider-value">{temperature.toFixed(2)}</span>
                      </div>
                    </AdvancedRow>
                    <div className="settings-section-title" style={{ paddingTop: 6 }}>Memory safety</div>
                    <AdvancedRow label="Safety mode" caption="Balanced redacts and warns; Strict rejects scanned patterns.">
                      <Segmented
                        options={["Balanced", "Strict", "Off"] as const}
                        value={safetyMode === "strict" ? "Strict" : safetyMode === "off" ? "Off" : "Balanced"}
                        onChange={(value) => {
                          const next = value.toLowerCase();
                          setSafetyMode(next);
                          void persistChat({ safety_mode: next });
                        }}
                      />
                    </AdvancedRow>
                    <AdvancedRow label="Min trust threshold" caption="Confidence a memory needs before it is stored.">
                      <div className="slider-row">
                        <input
                          className="slider"
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={safetyMinTrust}
                          onChange={(e) => setSafetyMinTrust(Number(e.target.value))}
                          onPointerUp={() => void persistChat({ safety_min_trust: safetyMinTrust })}
                          onKeyUp={() => void persistChat({ safety_min_trust: safetyMinTrust })}
                        />
                        <span className="slider-value">{safetyMinTrust.toFixed(2)}</span>
                      </div>
                    </AdvancedRow>
                    <AdvancedRow label="Max memory bytes" caption="Cap on a single saved memory.">
                      <input
                        className="input settings-input-sm"
                        type="number"
                        min={1024}
                        max={65536}
                        step={1024}
                        value={safetyMaxBytes}
                        onChange={(e) => setSafetyMaxBytes(Number(e.target.value))}
                        onBlur={() => void persistChat({ safety_max_total_bytes: safetyMaxBytes })}
                      />
                    </AdvancedRow>
                    <p className="setting-caption">
                      These overrides apply to new tutor threads. Notes remain user files and are never used as tutor memory.
                    </p>
                  </div>
                )}
              </div>
            </>
          )}

          {tab === "Models" && (
            <>
              <div>
                <h1 className="settings-title">Models</h1>
                <p className="setting-caption" style={{ paddingTop: 4 }}>
                  Choose a provider and model. API keys save only when you press Save key.
                </p>
              </div>

              {providerError && (
                <div className="error-box" style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12.5 }}>
                  <AlertTriangle size={15} style={{ color: "var(--color-red)" }} />
                  {providerError}
                </div>
              )}

              {!primaryProvider ? (
                <div className="muted-box" style={{ fontSize: 13 }}>
                  No providers configured. Create ~/.mathmate/models.json to add one.
                </div>
              ) : (
                <>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontFamily: "var(--font-display)", fontSize: 17, fontWeight: 500 }}>{primaryProvider.name}</span>
                    <span className="field-caption">Default provider</span>
                  </div>
                  <div className="settings-section">
                    <AdvancedRow label="Provider enabled" caption="Allow new tutor threads to use this provider.">
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span style={{ fontSize: 13 }}>{primaryProvider.enabled ? "Enabled" : "Disabled"}</span>
                        <span className={`badge${primaryProvider.enabled ? " badge-accent" : ""}`}>
                          {primaryProvider.enabled ? "Available" : "Off"}
                        </span>
                      </div>
                    </AdvancedRow>
                    <AdvancedRow
                      label="API key"
                      caption="Preferences save automatically. This key saves only with Save key; stored locally in ~/.mathmate/models.json and overrides OPENROUTER_API_KEY."
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <input
                          className="input"
                          style={{ width: 190 }}
                          type="password"
                          value={keyInput}
                          placeholder="Set key or leave blank for env var"
                          onChange={(e) => {
                            setKeyInput(e.target.value);
                            setKeySaved(false);
                            setKeyError(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") void handleSaveKey();
                          }}
                        />
                        <button type="button" className="btn btn-primary" onClick={() => void handleSaveKey()} disabled={keySaving}>
                          {keySaving ? "Saving…" : "Save key"}
                        </button>
                      </div>
                    </AdvancedRow>
                    {keyError && (
                      <div className="error-box" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--color-red)", fontSize: 13, fontWeight: 500 }}>
                          <AlertTriangle size={15} />
                          {keyError}
                        </div>
                      </div>
                    )}
                    {keySaved && (
                      <div className="accent-box" style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5 }}>
                        <Check size={15} style={{ color: "var(--color-accent)" }} />
                        Key saved locally. It overrides the environment variable.
                      </div>
                    )}
                    {keyError && (
                      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => void handleSaveKey()} disabled={keySaving}>
                          <RefreshCw size={13} /> Retry save
                        </button>
                        <button type="button" className="link" onClick={() => showToast("models.json lives at ~/.mathmate/models.json")}>
                          Reveal models.json
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="divider" />
                  <div className="settings-section">
                    <AdvancedRow label="Default model" caption="Used for new tutor threads.">
                      <span className="muted-box" style={{ minWidth: 290, height: 34, display: "inline-flex", alignItems: "center", paddingInline: 10, fontSize: 13 }}>
                        {primaryProvider.default_model}
                      </span>
                    </AdvancedRow>
                    <AdvancedRow label="Base URL" caption="OpenAI-compatible endpoint.">
                      <input className="input" style={{ width: 260 }} value={primaryProvider.base_url} readOnly />
                    </AdvancedRow>
                    <AdvancedRow
                      label="Model catalog"
                      caption={`${modelCatalog?.models.length ?? primaryProvider.models.length} models cached${modelCatalog?.fetched_at ? ` · fetched ${new Date(modelCatalog.fetched_at).toLocaleString()}` : ""}.`}
                    >
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => void fetchModelCatalog(true)}
                        disabled={modelCatalogLoading}
                      >
                        {modelCatalogLoading ? "Fetching…" : "Fetch models"}
                      </button>
                    </AdvancedRow>
                  </div>
                  <div className="divider" />
                  <AdvancedRow label="Provider file" caption="Providers, keys and endpoints live here.">
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <span className="muted-box" style={{ height: 34, display: "inline-flex", alignItems: "center", paddingInline: 10, fontSize: 13 }}>
                        ~/.mathmate/models.json
                      </span>
                      <button type="button" className="btn btn-secondary" onClick={() => showToast("models.json lives at ~/.mathmate/models.json")}>
                        Reveal
                      </button>
                    </div>
                  </AdvancedRow>
                </>
              )}
            </>
          )}

          {tab === "Plugins" && (
            <>
              <div>
                <h1 className="settings-title">Plugins</h1>
                <p className="setting-caption" style={{ paddingTop: 4 }}>
                  Optional additions to the study workspace. Each one lists the effect you will see.
                </p>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="settings-section-title">Installed</span>
                <span className="field-caption">
                  {optionalPlugins.filter((r) => r.status === "active").length} enabled · {optionalPlugins.filter((r) => r.status === "error").length} errors
                </span>
              </div>
              <div style={{ display: "flex", flexDirection: "column" }}>
                <div className="setting-row" style={{ borderBottom: "1px solid var(--color-border)" }}>
                  <div style={{ flex: 1 }}>
                    <div className="setting-label">Core study workspace</div>
                    <div className="setting-caption">Reading desk, library, notes and tutor. Always on.</div>
                    <div className="setting-caption" style={{ fontSize: 11.5 }}>Built in</div>
                  </div>
                  <span style={{ fontSize: 12, color: "var(--color-ink-muted)" }}>Built-in</span>
                </div>
                {pluginsLoading && <div className="field-caption" style={{ padding: "10px 0" }}>Loading plugins…</div>}
                {!pluginsLoading && optionalPlugins.map((record) => {
                  const active = record.status === "active";
                  return (
                    <div key={record.id} className="setting-row" style={{ borderBottom: "1px solid var(--color-border)", alignItems: "flex-start", paddingBlock: 12 }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="setting-label">{record.name}</div>
                        <div className="setting-caption" style={{ lineHeight: "18px" }}>{friendlyPluginEffect(record)}</div>
                        <div className="setting-caption" style={{ fontSize: 11.5 }}>
                          Shown in: {record.id.toLowerCase().includes("example") ? "Desk and Tutor answers" : "Study workspace"}
                        </div>
                        {record.error && <div style={{ fontSize: 11.5, color: "var(--color-red)", paddingTop: 4 }}>{record.error}</div>}
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
                        {record.canRetry && record.status === "error" && (
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void pluginHost.retry(record.id)}>
                            Retry
                          </button>
                        )}
                        {record.canToggle ? (
                          <>
                            <span style={{ fontSize: 12.5, color: active ? "var(--color-ink)" : "var(--color-ink-muted)" }}>
                              {active ? "Enabled" : "Disabled"}
                            </span>
                            <Toggle on={active} label={`Enable ${record.name}`} onClick={() => void pluginHost.setEnabled(record.id, !active)} />
                          </>
                        ) : (
                          <span className="badge">{record.status}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="divider" />
              <div className="settings-section">
                <div className="settings-section-title">Additional plugins</div>
                <p className="setting-caption" style={{ maxWidth: 720 }}>
                  Plugins are optional. Nothing runs unless it is enabled here, and disabling a plugin removes its additions
                  immediately. Built-in study features always stay on.
                </p>
                <div style={{ display: "flex", alignItems: "center", gap: 10, paddingTop: 4 }}>
                  <button type="button" className="btn btn-secondary" onClick={() => showToast("Plugins are loaded from src/ui/contributions")}>
                    <FolderOpen size={15} />
                    Open plugins folder
                  </button>
                  <span className="field-caption" style={{ fontSize: 12 }}>Reloaded when you open MathMate.</span>
                </div>
              </div>
            </>
          )}

          {tab === "About" && (
            <>
              <div>
                <h1 className="settings-title">About</h1>
                <p className="setting-caption" style={{ paddingTop: 4 }}>
                  MathMate — a reading-first math tutor.
                </p>
              </div>
              <div className="settings-section">
                <div className="settings-section-title">Build</div>
                <div className="setting-row" style={{ minHeight: 38 }}>
                  <span className="setting-label">Version</span>
                  <span style={{ fontSize: 13, color: "var(--color-ink-muted)" }}>3.0.0 preview</span>
                </div>
                <div className="setting-row" style={{ minHeight: 38 }}>
                  <span className="setting-label">Runtime</span>
                  <span style={{ fontSize: 13, color: "var(--color-ink-muted)" }}>Tauri 2 · React 19 · Rust</span>
                </div>
              </div>
              <div className="divider" />
              <div className="settings-section">
                <div className="settings-section-title">Credits</div>
                <div className="setting-row" style={{ minHeight: 38 }}>
                  <span className="setting-label">Typefaces</span>
                  <span style={{ fontSize: 13, color: "var(--color-ink-muted)" }}>Spectral · IBM Plex Sans</span>
                </div>
                <div className="setting-row" style={{ minHeight: 38 }}>
                  <span className="setting-label">Open source</span>
                  <span style={{ fontSize: 13, color: "var(--color-ink-muted)" }}>KaTeX · PDF.js · Plotly</span>
                </div>
              </div>
              <div className="divider" />
              <div className="settings-section">
                <div className="settings-section-title">Privacy</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <div>
                    <div className="setting-label">Stored on this device</div>
                    <div className="setting-caption" style={{ lineHeight: "19px" }}>
                      Your library, reading progress, notes and conversation history are stored locally.
                    </div>
                  </div>
                  <div>
                    <div className="setting-label">Sent when you use the tutor</div>
                    <div className="setting-caption" style={{ lineHeight: "19px" }}>
                      When you use the tutor, your question and included context are sent to your configured AI provider.
                    </div>
                  </div>
                  <div>
                    <div className="setting-label">Screenshots and notes</div>
                    <div className="setting-caption" style={{ lineHeight: "19px" }}>
                      A screenshot or note excerpt is sent only when you attach it to a message or allow the tutor to read that note.
                    </div>
                  </div>
                  <div className="muted-box" style={{ fontSize: 12.5, lineHeight: "18px" }}>
                    Notes are your files in a local vault. Browsing a vault does not send anything to a provider.
                  </div>
                </div>
              </div>
              <div className="divider" />
              <div className="setting-row" style={{ minHeight: 38 }}>
                <span className="setting-label">Licenses</span>
                <span style={{ display: "flex", gap: 12, alignItems: "center", fontSize: 13, color: "var(--color-ink-muted)" }}>
                  Bundled libraries, typefaces and notices.
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => showToast("License notices are bundled with the app")}>
                    View licenses
                  </button>
                </span>
              </div>
            </>
          )}
        </section>
      </div>

      {toast && (
        <div
          style={{
            position: "fixed",
            bottom: 24,
            left: "50%",
            transform: "translateX(-50%)",
            background: "var(--color-ink)",
            color: "var(--color-ground)",
            padding: "8px 18px",
            borderRadius: 6,
            fontSize: 13,
            fontWeight: 500,
            zIndex: 200,
            boxShadow: "var(--shadow-popover)",
            pointerEvents: "none",
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}
