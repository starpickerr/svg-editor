import { Shape } from '../../src/api.js';
import type { ShapeProvider } from '../../src/api.js';

export class BuiltinShapeProvider implements ShapeProvider {
  readonly syntax: string;
  constructor(readonly name: string, private readonly Constructor: new (id: string) => Shape) {
    this.syntax = `create ${name} <id> ${new Constructor('example').parameterSyntax} [in <containerId>]`.replace(/ +/g, ' ');
  }
  create(id: string, args?: readonly string[]): Shape {
    const shape = new this.Constructor(id);
    if (args !== undefined) shape.initialize(args);
    return shape;
  }
}
