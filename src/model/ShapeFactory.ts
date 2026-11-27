import { Shape } from './Shape.js';
import type { ShapeProvider } from '../extensions/ShapeProvider.js';

export class ShapeFactory {
  constructor(private readonly providers: readonly ShapeProvider[]) {}

  create(type: string, id: string, args?: readonly string[]): Shape {
    const provider = this.providers.find(entry => entry.name === type);
    if (!provider) throw new Error(`unknown shape type: ${type} (is the plugin loaded?)`);
    const shape = provider.create(id, args);
    if (!(shape instanceof Shape) || shape.id !== id) throw new Error(`invalid shape provider result: ${type}`);
    shape.validate();
    return shape;
  }

  restore(shape: Shape): Shape {
    const kind = shape.attributes()['data-kind'];
    const provider = this.providers.find(entry => entry.name === kind);
    if (!provider?.restore) return shape;
    const restored = provider.restore(shape);
    if (!(restored instanceof Shape) || restored.id !== shape.id) throw new Error(`invalid shape provider result: ${provider.name}`);
    restored.validate();
    return restored;
  }

  syntaxes(): string[] { return this.providers.map(provider => provider.syntax); }
}
