import { ExtensionRegistry } from '../extensions/ExtensionRegistry.js';
import type { Plugin, PluginManifest, Contributions } from '../extensions/Plugin.js';

export class PluginHost {
  constructor(readonly registry = new ExtensionRegistry()) {}

  activate(plugin: Plugin, manifest: PluginManifest, options?: unknown): string[] {
    const staged = new ExtensionRegistry();
    try {
      if (!plugin || typeof plugin.activate !== 'function') throw new Error('default export must implement activate');
      const result: unknown = plugin.activate(staged, options);
      if (result !== undefined) {
        if (result instanceof Promise) void result.catch(() => {});
        throw new Error('activate must be synchronous and return void');
      }
      const declared = this.names(manifest.contributes ?? {});
      const registered = this.names(staged.contributions());
      // Duplicate names are diagnosed before manifest comparison, without publishing any staged entry.
      this.checkDuplicates(staged);
      if (declared !== registered) return [`error: plugin manifest mismatch: ${manifest.name} (declared: ${declared}, registered: ${registered})`];
      this.registry.install(staged);
      return [];
    } catch (error) {
      const reason = (error instanceof Error ? error.message : String(error)).replace(/[\r\n]+/g, ' ');
      return [reason.startsWith('duplicate registration:') ? `error: ${reason}`
        : `error: plugin failed to activate: ${manifest.name} (${reason})`];
    } finally { staged.close(); }
  }

  private checkDuplicates(staged: ExtensionRegistry): void {
    const current = this.registry.contributions(); const incoming = staged.contributions();
    for (const category of ['shapes', 'commands', 'decorators', 'attributes'] as const) {
      for (const name of incoming[category] ?? []) {
        if (current[category]?.includes(name)) throw new Error(`duplicate registration: ${category}/${name}`);
      }
    }
  }

  private names(contributes: Contributions): string {
    const keys = ['shapes', 'commands', 'decorators', 'attributes'] as const;
    if (!contributes || typeof contributes !== 'object' || Array.isArray(contributes)
      || Object.keys(contributes).some(key => !keys.includes(key as typeof keys[number]))) throw new Error('invalid contributes');
    return keys.map(key => {
      const names = contributes[key] ?? [];
      if (!Array.isArray(names) || names.some(name => typeof name !== 'string' || !name.trim())
        || new Set(names).size !== names.length) throw new Error('invalid contributes');
      return `${key}=[${[...names].sort().join(',')}]`;
    }).join('; ');
  }
}
