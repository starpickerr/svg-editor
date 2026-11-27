import { Rect, Circle, Ellipse, Line, Text, Group } from '../../src/api.js';
import type { Plugin, PluginContext } from '../../src/api.js';
import { BuiltinShapeProvider } from './BuiltinShapeProvider.js';

export class BuiltinShapesPlugin implements Plugin {
  activate(context: PluginContext): void {
    context.registerShape(new BuiltinShapeProvider('rect', Rect));
    context.registerShape(new BuiltinShapeProvider('circle', Circle));
    context.registerShape(new BuiltinShapeProvider('ellipse', Ellipse));
    context.registerShape(new BuiltinShapeProvider('line', Line));
    context.registerShape(new BuiltinShapeProvider('text', Text));
    context.registerShape(new BuiltinShapeProvider('g', Group));
  }
}
export default new BuiltinShapesPlugin();
