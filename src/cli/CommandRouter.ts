import { Arguments } from './Arguments.js';
import type { Command } from '../extensions/Command.js';
import type { CommandContext } from '../extensions/CommandContext.js';

export class CommandRouter {
  private readonly commands: ReadonlyMap<string, Command>;
  constructor(commands: readonly Command[], private readonly context: CommandContext) {
    this.commands = new Map(commands.map(command => [command.name, command]));
  }

  execute(name: string, values: readonly string[]): string[] {
    const command = this.commands.get(name);
    if (!command) throw new Error(`unknown command: ${name}`);
    if (command.requiresDocument) void this.context.editor.document;
    const result = command.run(new Arguments(values), this.context);
    if (!Array.isArray(result) || result.some(line => typeof line !== 'string')) throw new Error(`invalid command result: ${name}`);
    return result;
  }
}
