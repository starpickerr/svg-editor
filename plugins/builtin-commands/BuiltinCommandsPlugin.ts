import type { Plugin, PluginContext } from '../../src/api.js';
import { BuiltinCommands } from './BuiltinCommands.js';

export class BuiltinCommandsPlugin implements Plugin {
  activate(context: PluginContext): void { new BuiltinCommands(context); }
}
export default new BuiltinCommandsPlugin();
