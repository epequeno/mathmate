import { describe, it, expect, vi, afterEach } from "vitest";
import {
  createUiRegistry,
  defineSlot,
  defineToken,
  type SlotEntry,
  type UiPlugin,
} from "./uiRegistry";

const DemoToken = defineToken<{ value: string }>({
  id: "test.demo",
  description: "Test token.",
});
const DemoSlot = defineSlot<{ value: string }>({
  id: "test.slot",
  description: "Test slot.",
});
interface TabMeta {
  label: string;
}
const TabSlot = defineSlot<{ value: string }, TabMeta>({
  id: "test.tabs",
  description: "Test slot with entry metadata.",
});

function ItemA({ value }: { value: string }) {
  return value;
}
function ItemB({ value }: { value: string }) {
  return value;
}
function ItemC({ value }: { value: string }) {
  return value;
}
function ItemD({ value }: { value: string }) {
  return value;
}

describe("uiRegistry", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("keeps contract descriptions on definitions", () => {
    expect(DemoToken.description).toBe("Test token.");
    expect(DemoSlot.description).toBe("Test slot.");
  });

  it("resolves a token and ignores a second non-replacement", () => {
    const registry = createUiRegistry();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    registry.registerComponent(DemoToken, ItemA);
    expect(registry.resolve(DemoToken)).toBe(ItemA);

    registry.registerComponent(DemoToken, ItemB);
    expect(registry.resolve(DemoToken)).toBe(ItemA);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("lets one replacement win and restores the previous impl on dispose", () => {
    const registry = createUiRegistry();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    registry.registerComponent(DemoToken, ItemA);
    const disposeReplacement = registry.registerComponent(DemoToken, ItemB, {
      replaces: true,
    });
    expect(registry.resolve(DemoToken)).toBe(ItemB);

    registry.registerComponent(DemoToken, ItemC, { replaces: true });
    expect(registry.resolve(DemoToken)).toBe(ItemB);
    expect(warn).toHaveBeenCalledTimes(1);

    disposeReplacement();
    expect(registry.resolve(DemoToken)).toBe(ItemA);
  });

  it("orders slot entries by order then registration and ignores duplicate ids", () => {
    const registry = createUiRegistry();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    registry.registerSlot<{ value: string }>({
      id: "b",
      slot: DemoSlot,
      order: 20,
      component: ItemB,
    });
    registry.registerSlot<{ value: string }>({
      id: "a",
      slot: DemoSlot,
      order: 10,
      component: ItemA,
    });
    registry.registerSlot<{ value: string }>({
      id: "c",
      slot: DemoSlot,
      order: 10,
      component: ItemC,
    });
    registry.registerSlot<{ value: string }>({
      id: "a",
      slot: DemoSlot,
      order: 0,
      component: ItemD,
    });

    expect(warn).toHaveBeenCalledTimes(1);
    const entries: readonly SlotEntry<{ value: string }>[] = registry.entries(DemoSlot);
    expect(entries.map((entry) => entry.id)).toEqual(["a", "c", "b"]);
    expect(registry.entries(DemoSlot)).toBe(entries);
  });

  it("stores and returns per-slot entry metadata", () => {
    const registry = createUiRegistry();
    registry.registerSlot({
      id: "one",
      slot: TabSlot,
      order: 30,
      meta: { label: "One" },
      component: ItemA,
    });
    registry.registerSlot({
      id: "two",
      slot: TabSlot,
      order: 10,
      meta: { label: "Two" },
      component: ItemB,
    });

    const entries = registry.entries(TabSlot);
    expect(entries.map((entry) => entry.id)).toEqual(["two", "one"]);
    expect(entries.map((entry) => entry.meta.label)).toEqual(["Two", "One"]);
  });

  it("removes a disposed slot entry and notifies subscribers", () => {
    const registry = createUiRegistry();
    const listener = vi.fn();
    const unsubscribe = registry.subscribe(listener);

    const disposeA = registry.registerSlot<{ value: string }>({
      id: "a",
      slot: DemoSlot,
      component: ItemA,
    });
    const disposeB = registry.registerSlot<{ value: string }>({
      id: "b",
      slot: DemoSlot,
      order: 20,
      component: ItemB,
    });
    expect(listener).toHaveBeenCalledTimes(2);

    const before = registry.entries(DemoSlot);
    disposeA();
    const after = registry.entries(DemoSlot);
    expect(after).not.toBe(before);
    expect(after.map((entry) => entry.id)).toEqual(["b"]);
    expect(listener).toHaveBeenCalledTimes(3);

    unsubscribe();
    disposeB();
    expect(listener).toHaveBeenCalledTimes(3);
    expect(registry.entries(DemoSlot)).toEqual([]);
  });

  it("disposes every registration a plugin made and restores built-ins", () => {
    const registry = createUiRegistry();
    registry.registerComponent(DemoToken, ItemA);

    const cleanups: string[] = [];
    const plugin: UiPlugin = {
      id: "test.plugin",
      activate(ctx) {
        ctx.registerComponent(DemoToken, ItemB, { replaces: true });
        ctx.registerSlot({
          id: "plugin-entry",
          slot: DemoSlot,
          component: ItemC,
        });
        ctx.onDispose(() => cleanups.push("first"));
        ctx.onDispose(() => cleanups.push("second"));
      },
    };

    const handle = registry.activate(plugin);
    expect(handle.active).toBe(true);
    expect(registry.hasActivePlugin("test.plugin")).toBe(true);
    expect(registry.resolve(DemoToken)).toBe(ItemB);
    expect(registry.entries(DemoSlot).map((entry) => entry.id)).toEqual(["plugin-entry"]);

    handle.dispose();
    expect(handle.active).toBe(false);
    expect(registry.hasActivePlugin("test.plugin")).toBe(false);
    expect(registry.resolve(DemoToken)).toBe(ItemA);
    expect(registry.entries(DemoSlot)).toEqual([]);
    expect(cleanups).toEqual(["second", "first"]);
  });

  it("rejects a duplicate active plugin id", () => {
    const registry = createUiRegistry();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const plugin: UiPlugin = {
      id: "test.duplicate",
      activate(ctx) {
        ctx.registerSlot({ id: "entry", slot: DemoSlot, component: ItemA });
      },
    };

    const first = registry.activate(plugin);
    const second = registry.activate(plugin);
    expect(first.active).toBe(true);
    expect(second.active).toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(registry.entries(DemoSlot)).toHaveLength(1);

    second.dispose();
    expect(first.active).toBe(true);
    first.dispose();
    expect(registry.hasActivePlugin("test.duplicate")).toBe(false);
  });

  it("cleans up partial registrations when activation throws", () => {
    const registry = createUiRegistry();
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const plugin: UiPlugin = {
      id: "test.broken",
      activate(ctx) {
        ctx.registerSlot({ id: "partial", slot: DemoSlot, component: ItemA });
        throw new Error("boom");
      },
    };

    expect(() => registry.activate(plugin)).toThrow("boom");
    expect(registry.hasActivePlugin("test.broken")).toBe(false);
    expect(registry.entries(DemoSlot)).toEqual([]);
    expect(consoleError).not.toHaveBeenCalled();
  });
});
