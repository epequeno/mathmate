import { create } from "zustand";
import { Config } from "../lib/api";
import { updateUiConfig as persistUiConfig } from "../lib/configPersistence";
import type { ModelCatalog, ModelCatalogEntry } from "../lib/types";
import { toAppError } from "../lib/error";

// ─── Theme helpers ────────────────────────────────────────────────────────────

export function applyTheme(theme: "system" | "light" | "dark") {
  const root = document.documentElement;
  if (theme === "light") {
    root.setAttribute("data-theme", "light");
  } else if (theme === "dark") {
    root.setAttribute("data-theme", "dark");
  } else {
    root.removeAttribute("data-theme");
  }
}

export interface ProviderConfig {
  name: string;
  enabled: boolean;
  env_key?: string;
  stored_api_key?: string;
  base_url: string;
  models: string[];
  default_model: string;
  fetch_models: boolean;
}

export interface BookViewState {
  page: number;
  zoom: number;
}

export interface ReadingDeskPrefs {
  approach?: string | null;
  depth?: string | null;
  reveal_one_hint?: boolean | null;
  hints_after_attempt?: boolean | null;
  show_reasoning?: boolean | null;
  use_recent_context?: boolean | null;
  practice_mode?: string | null;
  notes_policy?: string | null;
  save_history?: boolean | null;
  default_zoom?: string | null;
  pdf_dark_treatment?: boolean | null;
}

export interface UIConfig {
  font_size?: number | null;
  theme?: "system" | "light" | "dark" | null;
  disabled_plugins?: string[] | null;
  migration_banner_dismissed?: boolean | null;
  book_positions?: Record<string, BookViewState> | null;
  reading_desk?: ReadingDeskPrefs | null;
}

export interface AppConfig {
  latex: { engine: string };
  synapse: { vaults?: { name: string; path: string }[] | null; study_log_path?: string | null };
  chat?: {
    system_prompt?: string;
    max_tokens?: number;
    temperature?: number;
    safety_mode?: string;
    safety_min_trust?: number;
    safety_max_total_bytes?: number;
  } | null;
  ui?: UIConfig | null;
}

interface ConfigState {
  providers: ProviderConfig[];
  appConfig: AppConfig | null;
  loading: boolean;
  error: string | null;
  // Model catalog
  modelCatalog: ModelCatalog | null;
  modelCatalogLoading: boolean;
  modelCatalogError: string | null;
  visionFilterEnabled: boolean;
  // Phase 12C: Feature flag for timeline UI
  timelineEnabled: boolean;
  setTimelineEnabled: (v: boolean) => void;
  // Theme preference (persisted in ~/.mathmate/config.json)
  theme: "system" | "light" | "dark";
  setTheme: (theme: "system" | "light" | "dark") => void;
  /** Merge a patch into config.ui, update the store, and apply theme changes. */
  updateUiConfig: (patch: Partial<UIConfig>) => Promise<void>;
  loadConfig: () => Promise<void>;
  fetchModelCatalog: (forceRefresh?: boolean) => Promise<void>;
  loadCachedModelCatalog: () => Promise<void>;
  setVisionFilter: (enabled: boolean) => void;
}

export const useConfigStore = create<ConfigState>((set) => ({
  providers: [],
  appConfig: null,
  loading: false,
  error: null,
  // Model catalog
  modelCatalog: null,
  modelCatalogLoading: false,
  modelCatalogError: null,
  visionFilterEnabled: false,
  // Timeline rendering is always enabled — segments are the canonical format.
  timelineEnabled: true,
  setTimelineEnabled: (v: boolean) => set({ timelineEnabled: v }),
  // Theme preference — applied from config.ui.theme once the config loads
  theme: "system",
  setTheme: (theme) => {
    applyTheme(theme);
    set({ theme });
    void persistUiConfig({ theme })
      .then((appConfig) => set({ appConfig }))
      .catch((err) => console.error("[configStore] Failed to save theme:", err));
  },

  updateUiConfig: async (patch) => {
    try {
      const appConfig = await persistUiConfig(patch);
      const theme = patch.theme;
      if (theme === "system" || theme === "light" || theme === "dark") {
        applyTheme(theme);
      }
      set({ appConfig, ...(theme ? { theme } : {}) });
    } catch (err) {
      console.error("[configStore] Failed to save UI config:", err);
    }
  },

  loadConfig: async () => {
    set({ loading: true, error: null });
    try {

      const modelsConfig = await Config.getModels();
      let appConfig: AppConfig | null = null;
      try {
        appConfig = await Config.get();
      } catch {
        // non-fatal: app config load can fail silently
      }
      const storedTheme = appConfig?.ui?.theme;
      const theme: "system" | "light" | "dark" =
        storedTheme === "light" || storedTheme === "dark" || storedTheme === "system"
          ? storedTheme
          : "system";
      if (appConfig) applyTheme(theme);
      set({
        providers: modelsConfig.providers.filter((p) => p.enabled),
        appConfig,
        loading: false,
        ...(appConfig ? { theme } : {}),
      });
    } catch (err) {
      console.error("[configStore] Failed to load config:", err);
      set({ error: toAppError(err).message, loading: false });
    }
  },

  fetchModelCatalog: async (forceRefresh = false) => {
    set({ modelCatalogLoading: true, modelCatalogError: null });
    try {
      const catalog = await Config.fetchModels(forceRefresh);
      set({ modelCatalog: catalog, modelCatalogLoading: false });
    } catch (err) {
      console.error("[configStore] Failed to fetch model catalog:", err);
      set({ modelCatalogError: toAppError(err).message, modelCatalogLoading: false });
    }
  },

  loadCachedModelCatalog: async () => {
    try {
      const cached = await Config.getCachedModels();
      if (cached) {
        set({ modelCatalog: cached });
      }
    } catch {
      // Silently fail — cache is optional
    }
  },

  setVisionFilter: (enabled: boolean) => set({ visionFilterEnabled: enabled }),
}));
