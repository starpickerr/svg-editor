import { SvgDocument } from '../model/SvgDocument.js';
import type { AttributeHandler } from '../extensions/AttributeHandler.js';
import { EditCommand } from './EditCommand.js';

export class SetCommand extends EditCommand {
  constructor(private readonly id: string, private readonly attribute: string, private readonly value: string, private readonly handlers: readonly AttributeHandler[] = []) { super(); }
  protected override apply(document: SvgDocument): string {
    const shape = document.find(this.id);
    const matching = this.handlers.filter(handler => handler.handles(shape, this.attribute));
    if (matching.length > 1) throw new Error(`attribute handler conflict: ${this.id}/${this.attribute}`);
    if (matching.length) matching[0]!.apply(shape, this.attribute, this.value, document);
    else shape.setAttribute(this.attribute, this.value);
    return `${shape.label} updated: ${this.attribute}=${JSON.stringify(this.value)}`;
  }
}
