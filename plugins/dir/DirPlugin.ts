import type { Plugin, PluginContext } from '../../src/api.js';
import { DirCommand } from './DirCommand.js';
import { NodeDirectoryAdapter } from './NodeDirectoryAdapter.js';

export class DirPlugin implements Plugin {
  activate(context: PluginContext): void { context.registerCommand(new DirCommand(new NodeDirectoryAdapter())); }
}
export default new DirPlugin();
