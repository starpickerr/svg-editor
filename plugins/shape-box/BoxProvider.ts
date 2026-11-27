import { Group } from '../../src/api.js';
import type { Shape, ShapeProvider } from '../../src/api.js';
import { Box } from './Box.js';

export class BoxProvider implements ShapeProvider {
  readonly name = 'box';
  readonly syntax = 'create box <id> <x> <y> <w> <h> "title" [in <containerId>]';
  create(id: string, args: readonly string[] = []): Box {
    const box = new Box(id); box.initialize(args); return box;
  }
  restore(shape: Shape): Box {
    if (!(shape instanceof Group)) throw new Error(`invalid box: ${shape.id} (expected g)`);
    const box = new Box(shape.id);
    for (const [name, value] of Object.entries(shape.attributes())) box.importAttribute(name, value);
    for (const child of shape.children) box.insert(child.clone());
    box.validate(); return box;
  }
}
