import type { Command, CommandContext, Arguments } from '../../src/api.js';

export class StatsCommand implements Command {
  readonly name = 'stats';
  readonly syntax = 'stats';
  readonly requiresDocument = true;

  run(args: Arguments, context: CommandContext): string[] {
    args.expect(0);
    const counts = new Map<string, number>(); let containers = 0; let total = 0;
    for (const shape of context.editor.document.shapes) {
      if (shape.isContainer) containers++;
      else { counts.set(shape.tag, (counts.get(shape.tag) ?? 0) + 1); total++; }
    }
    return [[...counts].map(([type, count]) => `${type}: ${count}`)
      .concat(`(total ${total}, containers ${containers})`).join('  ')];
  }
}
