import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createUiRegistry, defineSlot, defineToken } from "../../lib/uiRegistry";
import { SlotOutlet, TokenOutlet } from "./RegistryOutlet";

const GreetingToken = defineToken<{ name: string }>({
  id: "test.greeting",
  description: "Test greeting token.",
});
const ListSlot = defineSlot<{ label: string }>({
  id: "test.list",
  description: "Test list slot.",
});
const TabSlot = defineSlot<{ label: string }, { title: string }>({
  id: "test.tabs",
  description: "Test tab slot.",
});

function BuiltInGreeting({ name }: { name: string }) {
  return <span>built-in {name}</span>;
}
function ReplacementGreeting({ name }: { name: string }) {
  return <strong>replacement {name}</strong>;
}
function FirstItem({ label }: { label: string }) {
  return <i>first {label}</i>;
}
function SecondItem({ label }: { label: string }) {
  return <b>second {label}</b>;
}

describe("RegistryOutlet", () => {
  it("renders nothing until a token has an implementation", () => {
    const registry = createUiRegistry();
    const html = renderToStaticMarkup(
      <TokenOutlet token={GreetingToken} props={{ name: "Ada" }} registry={registry} />,
    );
    expect(html).toBe("");
  });

  it("renders the active token implementation and its props", () => {
    const registry = createUiRegistry();
    registry.registerComponent(GreetingToken, BuiltInGreeting);

    const builtIn = renderToStaticMarkup(
      <TokenOutlet token={GreetingToken} props={{ name: "Ada" }} registry={registry} />,
    );
    expect(builtIn).toContain("built-in");
    expect(builtIn).toContain("Ada");

    registry.registerComponent(GreetingToken, ReplacementGreeting, { replaces: true });
    const replaced = renderToStaticMarkup(
      <TokenOutlet token={GreetingToken} props={{ name: "Grace" }} registry={registry} />,
    );
    expect(replaced).toContain("replacement");
    expect(replaced).toContain("Grace");
    expect(replaced).not.toContain("built-in");
  });

  it("renders slot entries in order with slot props", () => {
    const registry = createUiRegistry();
    registry.registerSlot({
      id: "second",
      slot: ListSlot,
      order: 20,
      component: SecondItem,
    });
    registry.registerSlot({
      id: "first",
      slot: ListSlot,
      order: 10,
      component: FirstItem,
    });

    const html = renderToStaticMarkup(
      <SlotOutlet slot={ListSlot} props={{ label: "item" }} registry={registry} />,
    );
    expect(html).toContain("first");
    expect(html).toContain("second");
    expect(html).toContain("item");
    expect(html.indexOf("first")).toBeLessThan(html.indexOf("second"));
  });

  it("renders only the requested entry when entryId is given", () => {
    const registry = createUiRegistry();
    registry.registerSlot({
      id: "one",
      slot: TabSlot,
      meta: { title: "One" },
      component: FirstItem,
    });
    registry.registerSlot({
      id: "two",
      slot: TabSlot,
      order: 20,
      meta: { title: "Two" },
      component: SecondItem,
    });

    const html = renderToStaticMarkup(
      <SlotOutlet slot={TabSlot} props={{ label: "tab" }} entryId="two" registry={registry} />,
    );
    expect(html).toContain("second");
    expect(html).not.toContain("first");
  });
});
