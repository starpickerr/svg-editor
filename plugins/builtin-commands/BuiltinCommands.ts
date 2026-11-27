import { SvgDocument, CreateCommand, DeleteCommand, MoveCommand, ScaleCommand, SetCommand,
  GroupCommand, UngroupCommand, AddToCommand, ReorderCommand } from '../../src/api.js';
import type { Arguments, EditCommand, CommandContext, PluginContext } from '../../src/api.js';
import { BuiltinCommand } from './BuiltinCommand.js';

export class BuiltinCommands {
  private readPath?: string;

  constructor(context: PluginContext) {
    this.register(context, 'init', 'init [w] [h]', (args, ctx) => this.init(args, ctx), false);
    this.register(context, 'read', 'read <file.svg>', (args, ctx) => this.read(args, ctx), false);
    this.register(context, 'save', 'save [file.svg]', (args, ctx) => this.save(args, ctx));
    this.register(context, 'canvas', 'canvas [w] [h]', (args, ctx) => this.canvas(args, ctx));
    this.register(context, 'create', 'create <type> <id> [params…] [in <containerId>]', (args, ctx) => this.create(args, ctx));
    this.register(context, 'delete', 'delete <id>', (args, ctx) => this.edit(ctx, args, 1, a => new DeleteCommand(a.string(0))));
    this.register(context, 'move', 'move <id> <dx> <dy>', (args, ctx) => this.edit(ctx, args, 3, a => new MoveCommand(a.string(0), a.number(1), a.number(2))));
    this.register(context, 'scale', 'scale <id> <factor>', (args, ctx) => this.edit(ctx, args, 2, a => new ScaleCommand(a.string(0), a.number(1))));
    this.register(context, 'set', 'set <id> <attr> <value>', (args, ctx) => this.edit(ctx, args, 3, a => new SetCommand(a.string(0), a.string(1), a.string(2), ctx.attributes)));
    this.register(context, 'group', 'group <newGid> <id1> <id2>…', (args, ctx) => {
      args.expect(3, Infinity); return [ctx.editor.execute(new GroupCommand(args.string(0), args.rest(1)))];
    });
    this.register(context, 'ungroup', 'ungroup <gid>', (args, ctx) => this.edit(ctx, args, 1, a => new UngroupCommand(a.string(0))));
    this.register(context, 'addto', 'addto <gid> <id>', (args, ctx) => this.edit(ctx, args, 2, a => new AddToCommand(a.string(0), a.string(1))));
    this.register(context, 'front', 'front <id>', (args, ctx) => this.edit(ctx, args, 1, a => new ReorderCommand(a.string(0), true)));
    this.register(context, 'back', 'back <id>', (args, ctx) => this.edit(ctx, args, 1, a => new ReorderCommand(a.string(0), false)));
    this.register(context, 'tree', 'tree [id]', (args, ctx) => {
      args.expect(0, 1); return [ctx.renderer.tree(ctx.editor.document, args.length ? args.string(0) : undefined, ctx.editor.savedDocument)];
    });
    this.register(context, 'show', 'show <id>', (args, ctx) => { args.expect(1); return [ctx.renderer.show(ctx.editor.document, args.string(0))]; });
    this.register(context, 'help', 'help', (args, ctx) => {
      args.expect(0);
      return [ctx.help().concat(['', ...ctx.shapes.syntaxes()]).join('\n')];
    });
    this.register(context, 'undo', 'undo', (args, ctx) => { args.expect(0); return [ctx.editor.undo()]; });
    this.register(context, 'redo', 'redo', (args, ctx) => { args.expect(0); return [ctx.editor.redo()]; });
  }

  private register(context: PluginContext, name: string, syntax: string,
    run: (args: Arguments, context: CommandContext) => string[], requiresDocument = true): void {
    context.registerCommand(new BuiltinCommand(name, syntax, run, requiresDocument));
  }

  private init(args: Arguments, ctx: CommandContext): string[] {
    args.expect(0, 2);
    const document = new SvgDocument(args.number(0, 800), args.number(1, 600));
    ctx.editor.load(document); this.readPath = undefined;
    return [`canvas ${document.width}x${document.height} created`];
  }

  private read(args: Arguments, ctx: CommandContext): string[] {
    args.expect(1);
    const path = args.string(0); const result = ctx.files.read(path);
    ctx.editor.load(result.document); this.readPath = path;
    return [...result.warnings, `read ${path} (${result.document.shapes.length} elements)`];
  }

  private save(args: Arguments, ctx: CommandContext): string[] {
    args.expect(0, 1);
    const path = args.length ? args.string(0) : this.readPath;
    if (path === undefined) throw new Error('no file path. use \'save <file.svg>\'');
    ctx.files.save(path, ctx.editor.document); ctx.editor.barrier(); ctx.editor.markSaved();
    return [`saved to ${path} (${ctx.editor.document.shapes.length} elements)`];
  }

  private canvas(args: Arguments, ctx: CommandContext): string[] {
    args.expect(0, 2);
    const document = ctx.editor.document;
    if (args.length) {
      const next = document.clone(); next.resize(args.number(0), args.number(1, document.height));
      ctx.editor.load(next, false);
    }
    return [`canvas ${ctx.editor.document.width}x${ctx.editor.document.height}`];
  }

  private create(args: Arguments, ctx: CommandContext): string[] {
    args.expect(2, Infinity);
    const parameters = args.rest(2);
    let containerId: string | undefined;
    if (parameters.length >= 2 && parameters.at(-2) === 'in') {
      containerId = parameters.pop()!; parameters.pop();
    }
    const shape = ctx.shapes.create(args.string(0), args.string(1), parameters);
    return [ctx.editor.execute(new CreateCommand(shape, containerId))];
  }

  private edit(ctx: CommandContext, args: Arguments, count: number, create: (args: Arguments) => EditCommand): string[] {
    args.expect(count); return [ctx.editor.execute(create(args))];
  }
}
