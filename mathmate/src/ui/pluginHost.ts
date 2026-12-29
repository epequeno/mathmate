/**
 * Plugin host: loads contribution modules, activates the ones the person
 * enabled, and exposes a live snapshot for the Plugins settings tab.
 *
 * - The built-in plugin (`mathmate.core`) is activated first and cannot be
 *   toggled off; contribution plugins default to enabled.
 * - Toggling off disposes the plugin's handle, removing all of its tokens and
 *   slot entries immediately; toggling on activates the loaded plugin again.
 * - Disabled plugin ids persist in `~/.mathmate/config.json` (`ui.disabled_plugins`).
 * - Load, validation, and activation failures are recorded on the plugin
 *   record (`status: "error"`, `error`) and shown in the UI; `retry()` reruns
 *   the load or activation.
 */
import { useSyncExternalStore } from "react";
import {
  uiRegistry,
  type PluginHandle,
  type UiPlugin,
  type UiRegistry,
} from "../lib/uiRegistry";
import { Config } from "../lib/api";
import { updateUiConfig } from "../lib/configPersistence";

export type PluginStatus = "active" | "disabled" | "error";
export type PluginSource = "builtin" | "contribution";

export interface PluginRecord {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly version?: string;
  readonly source: PluginSource;
  /** Contribution file path, relative to `src/ui/`. */
  readonly sourcePath?: string;
  readonly status: PluginStatus;
  readonly error?: string;
  readonly canToggle: boolean;
  readonly canRetry: boolean;
}

export interface PluginHostSnapshot {
  readonly loading: boolean;
  readonly records: readonly PluginRecord[];
}

type ContributionLoader = () => Promise<unknown>;

interface Entry {
  record: PluginRecord;
  plugin?: UiPlugin;
  handle?: PluginHandle;
  loader?: ContributionLoader;
  path?: string;
}

/** Persistence adapter; the default writes to ~/.mathmate/config.json. */
export interface PluginPreferences {
  loadDisabled(): Promise<readonly string[]>;
  saveDisabled(disabled: readonly string[]): Promise<void>;
}

const defaultPluginPreferences: PluginPreferences = {
  async loadDisabled() {
    const config = await Config.get();
    return config.ui?.disabled_plugins ?? [];
  },
  async saveDisabled(disabled) {
    await updateUiConfig({ disabled_plugins: [...disabled] });
  },
};

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isUiPlugin(value: unknown): value is UiPlugin {
  if (typeof value !== "object" || value === null) return false;
  if (!("id" in value) || typeof value.id !== "string" || value.id.trim() === "") {
    return false;
  }
  if (!("activate" in value) || typeof value.activate !== "function") return false;
  if ("name" in value && value.name !== undefined && typeof value.name !== "string") {
    return false;
  }
  if (
    "description" in value &&
    value.description !== undefined &&
    typeof value.description !== "string"
  ) {
    return false;
  }
  if ("version" in value && value.version !== undefined && typeof value.version !== "string") {
    return false;
  }
  return true;
}

function withStatus(
  record: PluginRecord,
  status: PluginStatus,
  error?: string,
): PluginRecord {
  const next: PluginRecord = {
    id: record.id,
    name: record.name,
    description: record.description,
    version: record.version,
    source: record.source,
    sourcePath: record.sourcePath,
    status,
    canToggle: record.canToggle,
    canRetry: record.canRetry,
  };
  return error === undefined ? next : { ...next, error };
}

function displayPath(path: string): string {
  return path.replace(/^\.\//, "");
}

function fileLabel(path: string): string {
  const base = path.split("/").pop() ?? path;
  return base.replace(/\.tsx?$/, "");
}

export class PluginHost {
  private readonly registry: UiRegistry;
  private readonly loaders: Record<string, ContributionLoader>;
  private readonly preferences: PluginPreferences;
  private readonly entries = new Map<string, Entry>();
  private readonly listeners = new Set<() => void>();
  private disabledIds = new Set<string>();
  private snapshot: PluginHostSnapshot = { loading: false, records: [] };
  private started = false;
  private loading = false;

  constructor(
    registry: UiRegistry,
    loaders: Record<string, ContributionLoader>,
    preferences: PluginPreferences = defaultPluginPreferences,
  ) {
    this.registry = registry;
    this.loaders = loaders;
    this.preferences = preferences;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): PluginHostSnapshot => this.snapshot;

  private publish(): void {
    const records = [...this.entries.values()]
      .map((entry) => entry.record)
      .sort((a, b) => {
        if (a.source !== b.source) return a.source === "builtin" ? -1 : 1;
        return a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
      });
    this.snapshot = { loading: this.loading, records: Object.freeze(records) };
    for (const listener of this.listeners) listener();
  }

  /**
   * Activate the built-in plugin, then load every contribution module.
   * Enabled contributions are activated as they load; disabled ones stay
   * unregistered until toggled on.
   */
  async start(builtin: UiPlugin): Promise<void> {
    if (this.started) return;
    this.started = true;
    this.activateBuiltin(builtin);

    const loaderEntries = Object.entries(this.loaders);
    this.loading = loaderEntries.length > 0;
    this.publish();
    if (loaderEntries.length === 0) return;

    const disabled = new Set<string>();
    try {
      for (const id of await this.preferences.loadDisabled()) {
        if (typeof id === "string") disabled.add(id);
      }
    } catch (error) {
      console.warn("[ui] could not load plugin preferences:", error);
    }
    this.disabledIds = new Set(disabled);
    await Promise.all(
      loaderEntries.map(([path, load]) => this.loadContribution(path, load, disabled)),
    );
    this.loading = false;
    this.publish();
  }

  private activateBuiltin(plugin: UiPlugin): void {
    const base: PluginRecord = {
      id: plugin.id,
      name: plugin.name ?? plugin.id,
      description: plugin.description ?? "",
      version: plugin.version,
      source: "builtin",
      status: "active",
      canToggle: false,
      canRetry: false,
    };
    const entry: Entry = { record: base, plugin };
    this.entries.set(plugin.id, entry);
    try {
      entry.handle = this.registry.activate(plugin);
    } catch (error) {
      entry.record = withStatus(base, "error", errorMessage(error));
    }
  }

  private async loadContribution(
    path: string,
    loader: ContributionLoader,
    disabled: Set<string>,
  ): Promise<void> {
    const fallbackId = `contribution:${displayPath(path)}`;
    let mod: unknown;
    try {
      mod = await loader();
    } catch (error) {
      this.entries.set(fallbackId, {
        record: {
          id: fallbackId,
          name: fileLabel(path),
          description: "Contribution module failed to load.",
          source: "contribution",
          sourcePath: displayPath(path),
          status: "error",
          error: errorMessage(error),
          canToggle: false,
          canRetry: true,
        },
        loader,
        path,
      });
      this.publish();
      return;
    }

    const plugin =
      typeof mod === "object" && mod !== null && "default" in mod
        ? mod.default
        : undefined;
    if (!isUiPlugin(plugin)) {
      this.entries.set(fallbackId, {
        record: {
          id: fallbackId,
          name: fileLabel(path),
          description: "Contribution module must default-export a UiPlugin.",
          source: "contribution",
          sourcePath: displayPath(path),
          status: "error",
          error: "No default UiPlugin export found.",
          canToggle: false,
          canRetry: true,
        },
        loader,
        path,
      });
      this.publish();
      return;
    }

    const base: PluginRecord = {
      id: plugin.id,
      name: plugin.name ?? plugin.id,
      description: plugin.description ?? "",
      version: plugin.version,
      source: "contribution",
      sourcePath: displayPath(path),
      status: "disabled",
      canToggle: true,
      canRetry: true,
    };

    if (this.entries.has(plugin.id)) {
      this.entries.set(fallbackId, {
        record: withStatus(
          {
            ...base,
            id: fallbackId,
            canToggle: false,
            canRetry: false,
          },
          "error",
          `Duplicate plugin id "${plugin.id}".`,
        ),
        loader,
        path,
      });
      this.publish();
      return;
    }

    const entry: Entry = { record: base, plugin, loader, path };
    this.entries.set(plugin.id, entry);
    if (disabled.has(plugin.id)) {
      this.publish();
      return;
    }
    this.activateEntry(entry);
  }

  private activateEntry(entry: Entry): boolean {
    if (!entry.plugin) return false;
    try {
      entry.handle = this.registry.activate(entry.plugin);
      entry.record = withStatus(entry.record, "active");
    } catch (error) {
      entry.handle = undefined;
      entry.record = withStatus(entry.record, "error", errorMessage(error));
    }
    this.publish();
    return entry.record.status === "active";
  }

  /** Enable or disable a contribution plugin. Returns true when the state changed. */
  async setEnabled(id: string, enabled: boolean): Promise<boolean> {
    const entry = this.entries.get(id);
    if (!entry || !entry.record.canToggle || !entry.plugin) return false;
    if (enabled) {
      if (entry.record.status === "active") {
        if (this.disabledIds.delete(id)) await this.persistDisabled();
        return true;
      }
      const active = this.activateEntry(entry);
      if (active) {
        this.disabledIds.delete(id);
        await this.persistDisabled();
      }
      return active;
    }

    if (entry.handle) {
      entry.handle.dispose();
      entry.handle = undefined;
    }
    entry.record = withStatus(entry.record, "disabled");
    this.disabledIds.add(id);
    this.publish();
    await this.persistDisabled();
    return true;
  }

  /** Retry loading or activating a failed contribution. */
  async retry(id: string): Promise<void> {
    const entry = this.entries.get(id);
    if (!entry || !entry.record.canRetry) return;
    if (entry.plugin) {
      entry.record = withStatus(entry.record, "disabled");
      const active = this.activateEntry(entry);
      if (active) {
        this.disabledIds.delete(entry.plugin.id);
        await this.persistDisabled();
      }
      return;
    }
    if (!entry.loader || !entry.path) return;
    this.entries.delete(id);
    this.publish();
    await this.loadContribution(entry.path, entry.loader, this.disabledIds);
  }

  /** Dispose every plugin and clear the host (tests and teardown). */
  stop(): void {
    for (const entry of this.entries.values()) {
      entry.handle?.dispose();
      entry.handle = undefined;
    }
    this.entries.clear();
    this.disabledIds = new Set();
    this.started = false;
    this.loading = false;
    this.publish();
  }

  private async persistDisabled(): Promise<void> {
    try {
      await this.preferences.saveDisabled([...this.disabledIds]);
    } catch (error) {
      console.warn("[ui] could not save plugin preferences:", error);
    }
  }
}

const contributionLoaders = import.meta.glob("./contributions/*.tsx");

/** Application-wide host bound to the default registry. */
export const pluginHost = new PluginHost(uiRegistry, contributionLoaders);

/** Live plugin records for React consumers (the Plugins settings tab). */
export function usePluginSnapshot(): PluginHostSnapshot {
  return useSyncExternalStore(
    pluginHost.subscribe,
    pluginHost.getSnapshot,
    pluginHost.getSnapshot,
  );
}
