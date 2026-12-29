/**
 * UI bootstrap: starts the plugin host with the built-in plugin, which then
 * loads and activates enabled contributions.
 */
import { pluginHost } from "./pluginHost";
import { builtinsPlugin } from "./builtins";

export function bootstrapUi(): void {
  void pluginHost.start(builtinsPlugin);
}
