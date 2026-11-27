import { SvgDocument } from '../model/SvgDocument.js';
import { Shape } from '../model/Shape.js';
import type { TreeDecorator, TreeLine } from '../extensions/TreeDecorator.js';

export class TextRenderer {
  constructor(private readonly decorators: readonly TreeDecorator[] = []) {}

  tree(document: SvgDocument, id?: string, savedDocument?: SvgDocument): string {
    const context = { document, savedDocument };
    if (id !== undefined) {
      const shape = document.find(id);
      return [this.line(shape.summary(), { ...context, shape }), ...this.children(shape.children, '', context)].join('\n');
    }
    return [this.line(`svg (${document.width}x${document.height})`, context), ...this.children(document.root.children, '', context)].join('\n');
  }

  show(document: SvgDocument, id: string): string {
    const shape = document.find(id); const parent = document.parentOf(shape);
    const attrs = Object.entries(shape.attributes()).filter(([name]) => name !== 'id');
    return [`${shape.label}  parent=${parent === document.root ? 'svg' : parent.label}`,
      ...attrs.map(([name, value]) => `  ${name}=${value}`),
      ...(shape.text === undefined ? [] : [`  text=${JSON.stringify(shape.text)}`])].join('\n');
  }

  private children(shapes: readonly Shape[], prefix: string, context: TreeLine): string[] {
    return shapes.flatMap((shape, index) => {
      const last = index === shapes.length - 1;
      return [`${prefix}${last ? '└── ' : '├── '}${this.line(shape.summary(), { ...context, shape })}`,
        ...this.children(shape.children, `${prefix}${last ? '    ' : '│   '}`, context)];
    });
  }
  private line(text: string, context: TreeLine): string {
    const labels = this.decorators.map(decorator => {
      const label = decorator.decorate(context);
      if (typeof label !== 'string' || /[\r\n]/.test(label)) throw new Error(`invalid tree decorator result: ${decorator.name}`);
      return label;
    }).filter(Boolean);
    return text + (labels.length ? ` ${labels.join(' ')}` : '');
  }

}
