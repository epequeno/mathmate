import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("./api", () => ({
  Config: { get: vi.fn(), save: vi.fn() },
}));

import { Config } from "./api";
import { updateAppConfig, updateUiConfig } from "./configPersistence";
import type { AppConfig } from "../stores/configStore";

let current: AppConfig;

describe("configPersistence", () => {
  beforeEach(() => {
    current = {
      latex: { engine: "katex" },
      synapse: {},
      chat: null,
      ui: { font_size: 15 },
    };
    vi.mocked(Config.get).mockImplementation(async () => structuredClone(current));
    vi.mocked(Config.save).mockImplementation(async (next) => {
      current = structuredClone(next);
    });
  });

  it("merges concurrent UI config patches without losing fields", async () => {
    await Promise.all([
      updateUiConfig({ theme: "dark" }),
      updateUiConfig({ disabled_plugins: ["example.widgets"] }),
      updateUiConfig({ book_positions: { p1: { page: 4, zoom: 1.25 } } }),
    ]);

    expect(current.ui).toMatchObject({
      font_size: 15,
      theme: "dark",
      disabled_plugins: ["example.widgets"],
      book_positions: { p1: { page: 4, zoom: 1.25 } },
    });
  });

  it("preserves other UI fields when settings save updates chat and font size", async () => {
    current.ui = {
      font_size: 15,
      theme: "dark",
      disabled_plugins: ["example.widgets"],
    };

    await updateAppConfig((config) => ({
      ...config,
      chat: { system_prompt: "Be brief", max_tokens: 2048 },
      ui: { ...(config.ui ?? {}), font_size: 18 },
    }));

    expect(current.chat).toMatchObject({ system_prompt: "Be brief", max_tokens: 2048 });
    expect(current.ui).toEqual({
      font_size: 18,
      theme: "dark",
      disabled_plugins: ["example.widgets"],
    });
  });

  it("keeps processing queued updates after a failed save", async () => {
    vi.mocked(Config.save).mockRejectedValueOnce(new Error("disk full"));

    await expect(updateUiConfig({ theme: "dark" })).rejects.toThrow("disk full");
    await updateUiConfig({ disabled_plugins: ["a"] });

    expect(current.ui?.theme).toBeUndefined();
    expect(current.ui?.disabled_plugins).toEqual(["a"]);
  });
});
