import type { SvgDocument } from '../model/SvgDocument.js';
import type { Shape } from '../model/Shape.js';
import type { EditCommand } from '../commands/EditCommand.js';
import type { AttributeHandler } from './AttributeHandler.js';

export interface EditorPort {
  readonly document: SvgDocument;
  readonly savedDocument?: SvgDocument;
  load(document: SvgDocument, saved?: boolean): void;
  barrier(): void;
  markSaved(): void;
  execute(command: EditCommand): string;
  undo(): string;
  redo(): string;
}
export interface ShapeCatalog {
  create(type: string, id: string, args?: readonly string[]): Shape;
  syntaxes(): string[];
}
export interface SvgFiles {
  read(path: string): { readonly document: SvgDocument; readonly warnings: readonly string[] };
  save(path: string, document: SvgDocument): void;
}
export interface RendererPort {
  tree(document: SvgDocument, id?: string, savedDocument?: SvgDocument): string;
  show(document: SvgDocument, id: string): string;
}
export interface CommandContext {
  readonly editor: EditorPort;
  readonly shapes: ShapeCatalog;
  readonly files: SvgFiles;
  readonly renderer: RendererPort;
  readonly attributes: readonly AttributeHandler[];
  help(): string[];
}
