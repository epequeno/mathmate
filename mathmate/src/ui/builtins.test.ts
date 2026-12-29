import { describe, it, expect } from "vitest";
import { createUiRegistry } from "../lib/uiRegistry";
import { builtinsPlugin } from "./builtins";
import {
  AssistantMessageBubbleContract,
  ChatComposerAboveContract,
  ChatComposerContract,
  ChatComposerControlsContract,
  ChatComposerFooterContract,
  ChatMessageContract,
  ContextPanelSectionsContract,
  SettingsSectionsContract,
  ToolResultMessageBubbleContract,
  UserMessageBubbleContract,
} from "./contracts";

describe("builtinsPlugin", () => {
  it("registers every contract's built-in implementation and slot entries", () => {
    const registry = createUiRegistry();
    const handle = registry.activate(builtinsPlugin);

    expect(registry.resolve(ChatMessageContract)).toBeDefined();
    expect(registry.resolve(UserMessageBubbleContract)).toBeTypeOf("function");
    expect(registry.resolve(AssistantMessageBubbleContract)).toBeTypeOf("function");
    expect(registry.resolve(ToolResultMessageBubbleContract)).toBeTypeOf("function");
    expect(registry.resolve(ChatComposerContract)).toBeTypeOf("function");

    expect(registry.entries(ChatComposerControlsContract).map((e) => e.id)).toEqual([
      "mathmate.composer.attach",
      "mathmate.composer.latex",
    ]);
    expect(registry.entries(ChatComposerFooterContract).map((e) => e.id)).toEqual([
      "mathmate.composer.disclaimer",
    ]);
    expect(registry.entries(ChatComposerAboveContract).map((e) => e.id)).toEqual([
      "mathmate.composer.mathPreview",
    ]);
    expect(registry.entries(SettingsSectionsContract).map((e) => e.meta.label)).toEqual([
      "General",
      "Chat",
      "Models",
      "Plugins",
      "About",
    ]);
    expect(registry.entries(ContextPanelSectionsContract)).toHaveLength(8);

    handle.dispose();
    expect(registry.resolve(ChatMessageContract)).toBeUndefined();
    expect(registry.entries(ChatComposerControlsContract)).toEqual([]);
    expect(registry.entries(SettingsSectionsContract)).toEqual([]);
  });
});
