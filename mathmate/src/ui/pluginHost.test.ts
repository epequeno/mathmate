import { describe, it, expect } from "vitest";
import { createUiRegistry, defineSlot, type UiPlugin } from "../lib/uiRegistry";
import { PluginHost, type PluginPreferences } from "./pluginHost";

const TestSlot = defineSlot<{ label: string }>({
  id: "test.plugins.slot",
  description: "Test slot for plugin host.",
});

function TestItem({ label }: { label: string }) {
  return label;
}

function plugin(id: string, entryId: string): UiPlugin {
  return {
    id,
    name: `Plugin ${id}`,
    description: `Description for ${id}`,
    version: "1.0.0",
    activate(ctx) {
      ctx.registerSlot({
        id: entryId,
        slot: TestSlot,
        component: TestItem,
      });
    },
  };
}

function memoryPreferences(initial: readonly string[] = []) {
  const disabled = new Set(initial);
  const saves: string[][] = [];
  const preferences: PluginPreferences = {
    loadDisabled: async () => [...disabled],
    saveDisabled: async (ids) => {
      disabled.clear();
      for (const id of ids) disabled.add(id);
      saves.push([...ids]);
    },
  };
  return { preferences, disabled, saves };
}

describe("PluginHost", () => {
  it("activates the built-in plugin and enabled contributions", async () => {
    const registry = createUiRegistry();
    const { preferences } = memoryPreferences();
    const builtin: UiPlugin = {
      id: "core",
      name: "Core",
      activate(ctx) {
        ctx.registerSlot({ id: "core-entry", slot: TestSlot, component: TestItem });
      },
    };
    const host = new PluginHost(
      registry,
      {
        "./contributions/alpha.tsx": async () => ({ default: plugin("alpha", "alpha-entry") }),
        "./contributions/beta.tsx": async () => ({ default: plugin("beta", "beta-entry") }),
      },
      preferences,
    );

    const starting = host.start(builtin);
    // Built-in is active synchronously; contributions resolve after load.
    expect(host.getSnapshot().records.find((r) => r.id === "core")?.status).toBe("active");
    await starting;

    const snapshot = host.getSnapshot();
    expect(snapshot.loading).toBe(false);
    expect(snapshot.records.map((r) => r.id)).toEqual(["core", "alpha", "beta"]);
    expect(snapshot.records[0]).toMatchObject({
      source: "builtin",
      status: "active",
      canToggle: false,
    });
    expect(snapshot.records[1]).toMatchObject({
      source: "contribution",
      sourcePath: "contributions/alpha.tsx",
      name: "Plugin alpha",
      description: "Description for alpha",
      version: "1.0.0",
      status: "active",
      canToggle: true,
    });
    expect(registry.entries(TestSlot).map((e) => e.id)).toEqual([
      "core-entry",
      "alpha-entry",
      "beta-entry",
    ]);
    host.stop();
  });

  it("disposes a toggled-off plugin, restores it on re-enable, and persists the choice", async () => {
    const registry = createUiRegistry();
    const { preferences, disabled, saves } = memoryPreferences();
    const builtin: UiPlugin = {
      id: "core",
      activate(ctx) {
        ctx.registerSlot({ id: "core-entry", slot: TestSlot, component: TestItem });
      },
    };
    const loaders = {
      "./contributions/alpha.tsx": async () => ({ default: plugin("alpha", "alpha-entry") }),
    };
    const host = new PluginHost(registry, loaders, preferences);
    await host.start(builtin);

    expect(await host.setEnabled("alpha", false)).toBe(true);
    expect(host.getSnapshot().records.find((r) => r.id === "alpha")?.status).toBe("disabled");
    expect(registry.entries(TestSlot).map((e) => e.id)).toEqual(["core-entry"]);
    expect([...disabled]).toEqual(["alpha"]);
    expect(saves[saves.length - 1]).toEqual(["alpha"]);

    // A fresh host reading the same preferences keeps alpha disabled.
    const registry2 = createUiRegistry();
    const host2 = new PluginHost(registry2, loaders, preferences);
    await host2.start(builtin);
    expect(host2.getSnapshot().records.find((r) => r.id === "alpha")?.status).toBe("disabled");
    expect(registry2.entries(TestSlot).map((e) => e.id)).toEqual(["core-entry"]);

    expect(await host2.setEnabled("alpha", true)).toBe(true);
    expect(host2.getSnapshot().records.find((r) => r.id === "alpha")?.status).toBe("active");
    expect(registry2.entries(TestSlot).map((e) => e.id)).toEqual(["core-entry", "alpha-entry"]);
    expect([...disabled]).toEqual([]);
    expect(saves[saves.length - 1]).toEqual([]);

    expect(await host2.setEnabled("core", false)).toBe(false);
    expect(host2.getSnapshot().records.find((r) => r.id === "core")?.status).toBe("active");
    host.stop();
    host2.stop();
  });

  it("falls back to enabled when plugin preferences cannot be read", async () => {
    const registry = createUiRegistry();
    const preferences: PluginPreferences = {
      loadDisabled: async () => {
        throw new Error("config unavailable");
      },
      saveDisabled: async () => {},
    };
    const host = new PluginHost(
      registry,
      { "./contributions/alpha.tsx": async () => ({ default: plugin("alpha", "alpha-entry") }) },
      preferences,
    );
    await host.start({ id: "core", activate() {} });

    expect(host.getSnapshot().records.find((r) => r.id === "alpha")?.status).toBe("active");
    expect(registry.entries(TestSlot).map((e) => e.id)).toEqual(["alpha-entry"]);
    host.stop();
  });

  it("records load errors and retries loading", async () => {
    const registry = createUiRegistry();
    const { preferences } = memoryPreferences();
    const builtin: UiPlugin = { id: "core", activate() {} };
    let fail = true;
    const host = new PluginHost(
      registry,
      {
        "./contributions/broken.tsx": async () => {
          if (fail) throw new Error("module exploded");
          return { default: plugin("recovered", "recovered-entry") };
        },
      },
      preferences,
    );
    await host.start(builtin);

    const failed = host.getSnapshot().records.find((r) => r.id !== "core");
    expect(failed).toMatchObject({
      sourcePath: "contributions/broken.tsx",
      status: "error",
      error: "module exploded",
      canToggle: false,
      canRetry: true,
    });
    expect(registry.entries(TestSlot)).toEqual([]);

    fail = false;
    await host.retry(failed!.id);
    const recovered = host.getSnapshot().records.find((r) => r.id === "recovered");
    expect(recovered?.status).toBe("active");
    expect(registry.entries(TestSlot).map((e) => e.id)).toEqual(["recovered-entry"]);
    host.stop();
  });

  it("rejects modules without a valid default plugin export", async () => {
    const registry = createUiRegistry();
    const { preferences } = memoryPreferences();
    const host = new PluginHost(
      registry,
      {
        "./contributions/invalid.tsx": async () => ({ default: { id: "x" } }),
      },
      preferences,
    );
    await host.start({ id: "core", activate() {} });

    const record = host.getSnapshot().records.find((r) => r.id !== "core");
    expect(record).toMatchObject({
      status: "error",
      canToggle: false,
      canRetry: true,
      description: "Contribution module must default-export a UiPlugin.",
    });
    host.stop();
  });

  it("rolls back and retries a plugin whose activation throws", async () => {
    const registry = createUiRegistry();
    const { preferences } = memoryPreferences();
    let broken = true;
    const flaky: UiPlugin = {
      id: "flaky",
      activate(ctx) {
        ctx.registerSlot({ id: "flaky-entry", slot: TestSlot, component: TestItem });
        if (broken) throw new Error("activate failed");
      },
    };
    const host = new PluginHost(
      registry,
      { "./contributions/flaky.tsx": async () => ({ default: flaky }) },
      preferences,
    );
    await host.start({ id: "core", activate() {} });

    const failed = host.getSnapshot().records.find((r) => r.id === "flaky");
    expect(failed).toMatchObject({ status: "error", error: "activate failed", canToggle: true });
    expect(registry.entries(TestSlot)).toEqual([]);

    broken = false;
    await host.retry("flaky");
    expect(host.getSnapshot().records.find((r) => r.id === "flaky")?.status).toBe("active");
    expect(registry.entries(TestSlot).map((e) => e.id)).toEqual(["flaky-entry"]);
    host.stop();
  });

  it("reports duplicate plugin ids as errors", async () => {
    const registry = createUiRegistry();
    const { preferences } = memoryPreferences();
    const host = new PluginHost(
      registry,
      {
        "./contributions/a.tsx": async () => ({ default: plugin("same", "a-entry") }),
        "./contributions/b.tsx": async () => ({ default: plugin("same", "b-entry") }),
      },
      preferences,
    );
    await host.start({ id: "core", activate() {} });

    const records = host.getSnapshot().records;
    const duplicate = records.find((r) => r.status === "error");
    expect(duplicate).toMatchObject({
      sourcePath: "contributions/b.tsx",
      error: 'Duplicate plugin id "same".',
      canToggle: false,
      canRetry: false,
    });
    host.stop();
  });
});
