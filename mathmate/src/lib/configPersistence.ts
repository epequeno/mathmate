/**
 * Serialized read-modify-write helpers for `~/.mathmate/config.json`.
 *
 * All app-config writers (settings save, theme, plugin toggles, migration
 * banner, book positions) go through this queue so concurrent updates do not
 * clobber each other.
 */
import { Config } from "./api";
import type { AppConfig, UIConfig } from "../stores/configStore";

let queue: Promise<unknown> = Promise.resolve();

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

/** Read the current config, apply `update`, and save it. */
export function updateAppConfig(update: (current: AppConfig) => AppConfig): Promise<AppConfig> {
  return enqueue(async () => {
    const current = await Config.get();
    const next = update(current);
    await Config.save(next);
    return next;
  });
}

/** Merge a patch into the `ui` section of the config. */
export function updateUiConfig(patch: Partial<UIConfig>): Promise<AppConfig> {
  return updateAppConfig((current) => ({
    ...current,
    ui: { ...(current.ui ?? {}), ...patch },
  }));
}
