import type { Plugin, PluginContext } from '../../src/api.js';
import { ModifiedStar } from './ModifiedStar.js';

export class TreeStarPlugin implements Plugin {
  activate(context: PluginContext): void { context.registerDecorator(new ModifiedStar()); }
}
export default new TreeStarPlugin();
