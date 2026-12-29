/**
 * UI extension registry — component tokens, named slots, and plugin scopes.
 *
 * A token is one replaceable component (the built-in implementation is
 * registered first; a later `{ replaces: true }` registration wins, and only
 * the first replacement is kept). A slot is a named place that holds any
 * number of entries, sorted by `order` then registration order. A slot entry
 * carries typed props and, for slots that declare metadata, a typed `meta`.
 *
 * Plugins register through a scope: `activate(plugin)` tracks every
 * registration the plugin makes and `handle.dispose()` removes them all in
 * reverse order (restoring overridden tokens). A failed activation cleans up
 * what it registered before rethrowing.
 */
import type { ComponentType } from "react";

export type EmptyProps = Record<string, never>;

export interface ExtensionDefinition {
  readonly id: string;
  /** What the extension point is and what its contract guarantees. */
  readonly description: string;
}

export interface ComponentToken<P extends object = EmptyProps> {
  readonly id: string;
  readonly description: string;
  /** Phantom type only; never set or read at runtime. */
  readonly __props?: P;
}

export interface Slot<
  P extends object = EmptyProps,
  M extends object | undefined = undefined,
> {
  readonly id: string;
  readonly description: string;
  /** Phantom type only; never set or read at runtime. */
  readonly __props?: P;
  /** Phantom type only; never set or read at runtime. */
  readonly __meta?: M;
}

export type SlotEntry<
  P extends object = EmptyProps,
  M extends object | undefined = undefined,
> = {
  readonly id: string;
  readonly slot: Slot<P, M>;
  readonly component: ComponentType<P>;
  /** Lower runs first; ties keep registration order. Default 0. */
  readonly order?: number;
} & (M extends object ? { readonly meta: M } : { readonly meta?: undefined });

export interface RegisterComponentOptions {
  /** Replace an existing implementation. Only the first replacement is kept. */
  readonly replaces?: boolean;
}

/** Registration methods a plugin receives; every registration is tracked. */
export interface PluginContext {
  readonly pluginId: string;
  registerComponent<P extends object>(
    token: ComponentToken<P>,
    component: ComponentType<P>,
    options?: RegisterComponentOptions,
  ): () => void;
  registerSlot<P extends object, M extends object | undefined = undefined>(
    entry: SlotEntry<P, M>,
  ): () => void;
  /** Register a cleanup to run when the plugin is disposed. */
  onDispose(cleanup: () => void): void;
}

export interface UiPlugin {
  readonly id: string;
  /** Human-readable name shown in the plugin manager; defaults to `id`. */
  readonly name?: string;
  /** One-line summary shown in the plugin manager. */
  readonly description?: string;
  readonly version?: string;
  activate(ctx: PluginContext): void;
}

export interface PluginHandle {
  readonly id: string;
  /** False before activation, after disposal, or when the id was already active. */
  readonly active: boolean;
  dispose(): void;
}

interface TokenImpl {
  /** Type-erased; `resolve()` restores the token's phantom prop type. */
  readonly component: unknown;
  readonly replaces: boolean;
}

interface StoredSlotEntry {
  readonly id: string;
  readonly component: unknown;
  readonly order?: number;
  readonly meta: unknown;
  readonly seq: number;
}

export function defineToken<P extends object = EmptyProps>(
  definition: ExtensionDefinition,
): ComponentToken<P> {
  return { id: definition.id, description: definition.description };
}

export function defineSlot<
  P extends object = EmptyProps,
  M extends object | undefined = undefined,
>(definition: ExtensionDefinition): Slot<P, M> {
  return { id: definition.id, description: definition.description };
}

export class UiRegistry {
  private readonly tokenImpls = new Map<string, TokenImpl[]>();
  private readonly slotEntries = new Map<string, StoredSlotEntry[]>();
  private readonly slotSnapshots = new Map<string, readonly unknown[]>();
  private readonly listeners = new Set<() => void>();
  private readonly activePlugins = new Set<string>();
  private revision = 0;
  private seq = 0;

  /** Stable snapshot for `useSyncExternalStore`. */
  getRevision = (): number => this.revision;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private notify(): void {
    this.revision++;
    this.slotSnapshots.clear();
    for (const listener of this.listeners) listener();
  }

  /**
   * Register an implementation for a component token.
   * Returns a disposer that removes this registration.
   */
  registerComponent<P extends object>(
    token: ComponentToken<P>,
    component: ComponentType<P>,
    options: RegisterComponentOptions = {},
  ): () => void {
    const isReplacement = options.replaces === true;
    const existing = this.tokenImpls.get(token.id) ?? [];

    if (isReplacement && existing.some((impl) => impl.replaces)) {
      console.warn(
        `[uiRegistry] "${token.id}" is already replaced; keeping the first replacement.`,
      );
      return () => {};
    }
    if (!isReplacement && existing.length > 0) {
      console.warn(
        `[uiRegistry] "${token.id}" already has an implementation; pass { replaces: true } to override it.`,
      );
      return () => {};
    }

    const impl: TokenImpl = { component, replaces: isReplacement };
    if (!this.tokenImpls.has(token.id)) this.tokenImpls.set(token.id, []);
    this.tokenImpls.get(token.id)!.push(impl);
    this.notify();

    let disposed = false;
    return () => {
      if (disposed) return;
      disposed = true;
      const impls = this.tokenImpls.get(token.id);
      if (!impls) return;
      const index = impls.indexOf(impl);
      if (index === -1) return;
      impls.splice(index, 1);
      if (impls.length === 0) this.tokenImpls.delete(token.id);
      this.notify();
    };
  }

  resolve<P extends object>(token: ComponentToken<P>): ComponentType<P> | undefined {
    const impls = this.tokenImpls.get(token.id);
    if (!impls || impls.length === 0) return undefined;
    return impls[impls.length - 1].component as ComponentType<P>;
  }

  /**
   * Add an entry to a slot.
   * Returns a disposer that removes this entry.
   */
  registerSlot<
    P extends object,
    M extends object | undefined = undefined,
  >(entry: SlotEntry<P, M>): () => void {
    const existing = this.slotEntries.get(entry.slot.id) ?? [];
    if (existing.some((stored) => stored.id === entry.id)) {
      console.warn(
        `[uiRegistry] slot "${entry.slot.id}" already has an entry "${entry.id}"; ignoring duplicate.`,
      );
      return () => {};
    }

    const meta: unknown = "meta" in entry ? entry.meta : undefined;
    const stored: StoredSlotEntry = {
      id: entry.id,
      component: entry.component,
      order: entry.order,
      meta,
      seq: this.seq++,
    };
    if (!this.slotEntries.has(entry.slot.id)) this.slotEntries.set(entry.slot.id, []);
    this.slotEntries.get(entry.slot.id)!.push(stored);
    this.notify();

    let disposed = false;
    return () => {
      if (disposed) return;
      disposed = true;
      const entries = this.slotEntries.get(entry.slot.id);
      if (!entries) return;
      const index = entries.indexOf(stored);
      if (index === -1) return;
      entries.splice(index, 1);
      if (entries.length === 0) this.slotEntries.delete(entry.slot.id);
      this.notify();
    };
  }

  /** Entries for a slot, ordered and referentially stable between changes. */
  entries<
    P extends object,
    M extends object | undefined = undefined,
  >(slot: Slot<P, M>): readonly SlotEntry<P, M>[] {
    const cached = this.slotSnapshots.get(slot.id);
    if (cached) return cached as readonly SlotEntry<P, M>[];

    const list = this.slotEntries.get(slot.id) ?? [];
    const sorted = [...list].sort(
      (a, b) => (a.order ?? 0) - (b.order ?? 0) || a.seq - b.seq,
    );
    const snapshot = sorted.map((stored) => ({
      id: stored.id,
      slot,
      component: stored.component as ComponentType<P>,
      order: stored.order,
      meta: stored.meta,
    })) as unknown as SlotEntry<P, M>[];
    const frozen: readonly SlotEntry<P, M>[] = Object.freeze(snapshot);
    this.slotSnapshots.set(slot.id, frozen);
    return frozen;
  }

  /**
   * Activate a plugin. Every registration it makes through `ctx` is removed
   * when the returned handle is disposed. If activation throws, partial
   * registrations are disposed before the error is rethrown.
   */
  activate(plugin: UiPlugin): PluginHandle {
    if (this.activePlugins.has(plugin.id)) {
      console.warn(`[uiRegistry] plugin "${plugin.id}" is already active; ignoring.`);
      return { id: plugin.id, active: false, dispose: () => {} };
    }

    this.activePlugins.add(plugin.id);
    const cleanups: (() => void)[] = [];
    let disposed = false;

    const dispose = () => {
      if (disposed) return;
      disposed = true;
      for (let i = cleanups.length - 1; i >= 0; i--) {
        try {
          cleanups[i]();
        } catch (error) {
          console.error(
            `[uiRegistry] plugin "${plugin.id}" cleanup failed:`,
            error,
          );
        }
      }
      this.activePlugins.delete(plugin.id);
    };

    const ctx: PluginContext = {
      pluginId: plugin.id,
      registerComponent: (token, component, options) => {
        const remove = this.registerComponent(token, component, options);
        cleanups.push(remove);
        return remove;
      },
      registerSlot: (entry) => {
        const remove = this.registerSlot(entry);
        cleanups.push(remove);
        return remove;
      },
      onDispose: (cleanup) => {
        cleanups.push(cleanup);
      },
    };

    try {
      plugin.activate(ctx);
    } catch (error) {
      dispose();
      throw error;
    }

    return {
      id: plugin.id,
      get active() {
        return !disposed;
      },
      dispose,
    };
  }

  hasActivePlugin(id: string): boolean {
    return this.activePlugins.has(id);
  }
}

export function createUiRegistry(): UiRegistry {
  return new UiRegistry();
}

/** The application registry. Built-ins and contributions both register here. */
export const uiRegistry = createUiRegistry();
