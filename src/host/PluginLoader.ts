import { readFileSync, statSync, existsSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { PluginHost } from './PluginHost.js';
import type { Plugin, PluginManifest } from '../extensions/Plugin.js';

interface PluginEntry { module: string; enabled?: boolean; options?: unknown; }

export class PluginLoader {
  constructor(private readonly host: PluginHost) {}

  async loadConfig(path: string): Promise<string[]> {
    let entries: PluginEntry[];
    try {
      const config: unknown = JSON.parse(readFileSync(path, 'utf8'));
      if (!config || typeof config !== 'object' || Array.isArray(config)
        || Object.keys(config).some(key => key !== 'plugins') || !('plugins' in config) || !Array.isArray(config.plugins)) throw new Error();
      entries = config.plugins;
      if (entries.some(entry => !entry || typeof entry !== 'object' || Array.isArray(entry)
        || typeof entry.module !== 'string' || !entry.module.trim()
        || (entry.enabled !== undefined && typeof entry.enabled !== 'boolean')
        || Object.keys(entry).some(key => !['module', 'enabled', 'options'].includes(key)))) throw new Error();
    } catch { return ['error: invalid plugin config']; }
    const errors: string[] = [];
    for (const entry of entries) {
      if (entry.enabled === false) continue;
      errors.push(...await this.load(entry.module, dirname(resolve(path)), entry.options));
    }
    return errors;
  }

  async load(module: string, directory: string, options?: unknown): Promise<string[]> {
    let entry: string; let manifestPath: string;
    try {
      const require = createRequire(join(directory, 'plugins.config.json'));
      const location = module.startsWith('.') || isAbsolute(module) ? resolve(directory, module) : module;
      if (isAbsolute(location) && statSync(location).isDirectory()) {
        manifestPath = join(location, 'package.json');
        const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
        entry = require.resolve(resolve(location, manifest.main ?? 'index.js'));
      } else {
        entry = require.resolve(location);
        let parent = dirname(entry);
        while (!existsSync(join(parent, 'package.json')) && dirname(parent) !== parent) parent = dirname(parent);
        manifestPath = join(parent, 'package.json');
      }
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code === 'MODULE_NOT_FOUND' || code === 'ENOENT') return [`error: plugin not found: ${module}`];
      return [this.failure(module, error)];
    }
    let name = module;
    try {
      const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as PluginManifest;
      if (typeof manifest.name !== 'string' || !manifest.name.trim()) throw new Error('invalid plugin manifest');
      name = manifest.name;
      const exports = await import(pathToFileURL(entry).href);
      if (!('default' in exports)) return [`error: plugin has no default export: ${module}`];
      return this.host.activate(exports.default as Plugin, manifest, options);
    } catch (error) { return [this.failure(name, error)]; }
  }

  private failure(name: string, error: unknown): string {
    const reason = (error instanceof Error ? error.message : String(error)).replace(/[\r\n]+/g, ' ');
    return `error: plugin failed to activate: ${name} (${reason})`;
  }
}
