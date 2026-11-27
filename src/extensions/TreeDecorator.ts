import type { Shape } from '../model/Shape.js';
import type { SvgDocument } from '../model/SvgDocument.js';

export interface TreeLine {
  readonly document: SvgDocument;
  readonly savedDocument?: SvgDocument;
  readonly shape?: Shape;
}

export interface TreeDecorator {
  readonly name: string;
  decorate(line: TreeLine): string;
}
