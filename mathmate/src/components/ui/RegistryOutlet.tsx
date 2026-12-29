/**
 * React bindings for the UI extension registry.
 *
 * `TokenOutlet` renders the active implementation of a component token.
 * `SlotOutlet` renders every entry of a slot (or one entry when `entryId` is
 * given), each isolated in an ErrorBoundary so a broken contribution cannot
 * take down the page. Both subscribe to the registry, so late plugin
 * activation and disposal re-render the outlet.
 */
import { createElement, useSyncExternalStore } from "react";
import {
  uiRegistry,
  type ComponentToken,
  type Slot,
  type SlotEntry,
  type UiRegistry,
} from "../../lib/uiRegistry";
import { ErrorBoundary } from "../ErrorBoundary";

export function useSlotEntries<
  P extends object,
  M extends object | undefined = undefined,
>(slot: Slot<P, M>, registry: UiRegistry = uiRegistry): readonly SlotEntry<P, M>[] {
  useSyncExternalStore(registry.subscribe, registry.getRevision, registry.getRevision);
  return registry.entries(slot);
}

export function TokenOutlet<P extends object>({
  token,
  props,
  registry = uiRegistry,
}: {
  token: ComponentToken<P>;
  props: P;
  registry?: UiRegistry;
}) {
  useSyncExternalStore(registry.subscribe, registry.getRevision, registry.getRevision);
  const Impl = registry.resolve(token);
  if (!Impl) return null;
  return createElement(Impl, props);
}

export function SlotOutlet<
  P extends object,
  M extends object | undefined = undefined,
>({
  slot,
  props,
  entryId,
  registry = uiRegistry,
}: {
  slot: Slot<P, M>;
  props: P;
  /** Render only the entry with this id (e.g. the active settings tab). */
  entryId?: string;
  registry?: UiRegistry;
}) {
  const entries = useSlotEntries(slot, registry);
  const shown = entryId === undefined
    ? entries
    : entries.filter((entry) => entry.id === entryId);
  return (
    <>
      {shown.map((entry) => (
        <ErrorBoundary key={entry.id}>
          {createElement(entry.component, props)}
        </ErrorBoundary>
      ))}
    </>
  );
}
