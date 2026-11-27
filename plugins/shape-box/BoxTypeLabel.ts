import type { TreeDecorator, TreeLine } from '../../src/api.js';
import { Box } from './Box.js';

export class BoxTypeLabel implements TreeDecorator {
  readonly name = 'box-type-label';
  decorate(line: TreeLine): string { return line.shape instanceof Box ? '(box)' : ''; }
}
