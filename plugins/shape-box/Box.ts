import { Group, Rect, Text, Values } from '../../src/api.js';
import type { Shape } from '../../src/api.js';

export class Box extends Group {
  override get label(): string { return `box#${this.id}`; }
  override get parameterSyntax(): string { return '<x> <y> <w> <h> "title"'; }

  override initialize(args: readonly string[]): void {
    Values.arity(args, 5);
    const rect = new Rect(`${this.id}-rect`); rect.initialize([...args.slice(0, 4), '#4a90d9']);
    const text = new Text(`${this.id}-label`);
    text.initialize([String(Values.finite(Values.number(args[0]!) + 20)),
      String(Values.finite(Values.number(args[1]!) + 35)), args[4]!]);
    this.insert(rect); this.insert(text); this.validate();
  }

  setFill(value: string): void { this.frame.setAttribute('fill', value); }
  setLabel(value: string): void { this.caption.setAttribute('text', value); }

  private get frame(): Rect {
    const shape = this.children.find(child => child.id === `${this.id}-rect`);
    if (!(shape instanceof Rect)) throw new Error(`invalid box: ${this.id} (missing or invalid rect)`);
    return shape;
  }
  private get caption(): Text {
    const shape = this.children.find(child => child.id === `${this.id}-label`);
    if (!(shape instanceof Text)) throw new Error(`invalid box: ${this.id} (missing or invalid label)`);
    return shape;
  }

  override validate(): void { void this.frame; void this.caption; super.validate(); }
  override assertUngroupable(): void { throw new Error(`cannot ungroup composite shape: ${this.id}`); }
  override remove(shape: Shape): number {
    if (shape.id === `${this.id}-rect` || shape.id === `${this.id}-label`) throw new Error(`cannot detach required part: ${shape.id}`);
    return super.remove(shape);
  }
  override attributes(): Record<string, string> { return { ...super.attributes(), 'data-kind': 'box' }; }
  override summary(): string {
    const attrs = Object.entries(this.attributes()).filter(([name]) => name !== 'id' && name !== 'data-kind');
    return `g#${this.id}` + (attrs.length ? `  ${attrs.map(([name, value]) => `${name}=${value}`).join(' ')}` : '');
  }
  override clone(): Box {
    const copy = new Box(this.id); this.copyCommon(copy);
    for (const child of this.children) copy.insert(child.clone());
    return copy;
  }
}
