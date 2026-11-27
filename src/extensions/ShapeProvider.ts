import type { Shape } from '../model/Shape.js';

export interface ShapeProvider {
  readonly name: string;
  readonly syntax: string;
  create(id: string, args?: readonly string[]): Shape;
  restore?(shape: Shape): Shape;
}
