import type { PluginContext, Contributions } from './Plugin.js';
import type { ShapeProvider } from './ShapeProvider.js';
import type { Command } from './Command.js';
import type { TreeDecorator } from './TreeDecorator.js';
import type { AttributeHandler } from './AttributeHandler.js';

type Extensions = { shapes: ShapeProvider; commands: Command; decorators: TreeDecorator; attributes: AttributeHandler };

export class ExtensionRegistry implements PluginContext {
  private readonly entries: { [K in keyof Extensions]: Map<string, Extensions[K]> } = {
    shapes: new Map(), commands: new Map(), decorators: new Map(), attributes: new Map(),
  };
  private sealed = false;

  registerShape(provider: ShapeProvider): void { this.register('shapes', provider, ['create']); }
  registerCommand(command: Command): void { this.register('commands', command, ['run']); }
  registerDecorator(decorator: TreeDecorator): void { this.register('decorators', decorator, ['decorate']); }
  registerAttribute(handler: AttributeHandler): void { this.register('attributes', handler, ['handles', 'apply']); }
  get shapes(): readonly ShapeProvider[] { return [...this.entries.shapes.values()]; }
  get commands(): readonly Command[] { return [...this.entries.commands.values()]; }
  get decorators(): readonly TreeDecorator[] { return [...this.entries.decorators.values()]; }
  get attributes(): readonly AttributeHandler[] { return [...this.entries.attributes.values()]; }

  contributions(): Contributions {
    return Object.fromEntries(Object.entries(this.entries).map(([category, entries]) => [category, [...entries.keys()].sort()]));
  }

  close(): void { this.sealed = true; }

  install(staged: ExtensionRegistry): void {
    for (const category of Object.keys(this.entries) as (keyof Extensions)[]) {
      for (const name of staged.entries[category].keys()) {
        if (this.entries[category].has(name)) throw new Error(`duplicate registration: ${category}/${name}`);
      }
    }
    this.merge(this.entries.shapes, staged.entries.shapes);
    this.merge(this.entries.commands, staged.entries.commands);
    this.merge(this.entries.decorators, staged.entries.decorators);
    this.merge(this.entries.attributes, staged.entries.attributes);
  }

  private merge<T>(target: Map<string, T>, source: Map<string, T>): void {
    for (const [name, entry] of source) target.set(name, entry);
  }

  private register<K extends keyof Extensions>(category: K, entry: Extensions[K], methods: readonly string[]): void {
    if (this.sealed) throw new Error('plugin registration is closed');
    if (!entry || typeof entry.name !== 'string' || !entry.name.trim()
      || methods.some(method => typeof (entry as unknown as Record<string, unknown>)[method] !== 'function')) {
      throw new Error(`invalid extension: ${category}`);
    }
    if ((category === 'shapes' || category === 'commands') && typeof (entry as ShapeProvider | Command).syntax !== 'string') {
      throw new Error(`invalid extension: ${category}/${entry.name}`);
    }
    if (category === 'commands' && typeof (entry as Command).requiresDocument !== 'boolean') throw new Error('invalid command contract');
    if (this.entries[category].has(entry.name)) throw new Error(`duplicate registration: ${category}/${entry.name}`);
    this.entries[category].set(entry.name, entry);
  }
}
