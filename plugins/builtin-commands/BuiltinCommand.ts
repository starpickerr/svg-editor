import type { Command, CommandContext, Arguments } from '../../src/api.js';

export class BuiltinCommand implements Command {
  constructor(readonly name: string, readonly syntax: string,
    private readonly action: (args: Arguments, context: CommandContext) => string[], readonly requiresDocument = true) {}
  run(args: Arguments, context: CommandContext): string[] { return this.action(args, context); }
}
