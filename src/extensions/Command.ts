import type { Arguments } from '../cli/Arguments.js';
import type { CommandContext } from './CommandContext.js';

export interface Command {
  readonly name: string;
  readonly syntax: string;
  readonly requiresDocument: boolean;
  run(args: Arguments, context: CommandContext): string[];
}
