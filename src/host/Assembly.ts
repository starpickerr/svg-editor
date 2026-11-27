import { readFileSync } from 'node:fs';
import { PluginHost } from './PluginHost.js';
import { PluginLoader } from './PluginLoader.js';
import { Editor } from '../commands/Editor.js';
import { ShapeFactory } from '../model/ShapeFactory.js';
import { SvgCodec } from '../svg/SvgCodec.js';
import { SvgFileStore } from '../svg/SvgFileStore.js';
import { TextRenderer } from '../cli/TextRenderer.js';
import { CommandRouter } from '../cli/CommandRouter.js';
import { CliSession } from '../cli/CliSession.js';
import star from '../../plugins/tree-star/TreeStarPlugin.js';
import box from '../../plugins/shape-box/BoxPlugin.js';
import stats from '../../plugins/stats/StatsPlugin.js';
import dir from '../../plugins/dir/DirPlugin.js';
import builtinShapes from '../../plugins/builtin-shapes/BuiltinShapesPlugin.js';
import builtinCommands from '../../plugins/builtin-commands/BuiltinCommandsPlugin.js';
import type { Plugin, PluginManifest } from '../extensions/Plugin.js';
import type { CommandContext } from '../extensions/CommandContext.js';

export class Assembly {
  readonly host = new PluginHost();
  readonly errors: string[] = [];

  constructor() {
    this.add(builtinShapes, new URL('../../plugins/builtin-shapes/package.json', import.meta.url));
    this.add(builtinCommands, new URL('../../plugins/builtin-commands/package.json', import.meta.url));
  }

  add(plugin: Plugin, manifestUrl: URL, options?: unknown): void {
    const manifest = JSON.parse(readFileSync(manifestUrl, 'utf8')) as PluginManifest;
    this.errors.push(...this.host.activate(plugin, manifest, options));
  }

  async configure(path: string): Promise<void> { this.errors.push(...await new PluginLoader(this.host).loadConfig(path)); }

  context(): CommandContext {
    const registry = this.host.registry;
    return { editor: new Editor(), shapes: this.factory(), files: new SvgFileStore(new SvgCodec(this.factory())),
      renderer: new TextRenderer(registry.decorators), attributes: registry.attributes,
      help: () => registry.commands.map(command => command.syntax) };
  }

  factory(): ShapeFactory { return new ShapeFactory(this.host.registry.shapes); }
  session(): CliSession { return new CliSession(new CommandRouter(this.host.registry.commands, this.context())); }

  static async start(args: readonly string[]): Promise<Assembly> {
    const assembly = new Assembly();
    if (args.length === 1 && args[0] === '--builtin-only') return assembly;
    if (args.length === 2 && args[0] === '--config') { await assembly.configure(args[1]!); return assembly; }
    if (args.length) { assembly.errors.push('error: usage: cli [--builtin-only | --config <file>]'); return assembly; }
    assembly.optional();
    return assembly;
  }

  private optional(): void {
    this.add(stats, new URL('../../plugins/stats/package.json', import.meta.url));
    this.add(dir, new URL('../../plugins/dir/package.json', import.meta.url));
    this.add(box, new URL('../../plugins/shape-box/package.json', import.meta.url));
    this.add(star, new URL('../../plugins/tree-star/package.json', import.meta.url));
  }
}
