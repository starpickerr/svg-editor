import type { TreeDecorator, TreeLine, Shape, SvgDocument } from '../../src/api.js';

export class ModifiedStar implements TreeDecorator {
  readonly name = 'modified-star';
  private saved?: SvgDocument;
  private readonly fingerprints = new Map<string, string>();
  private rootFingerprint?: string;

  decorate(line: TreeLine): string {
    if (this.saved !== line.savedDocument) {
      this.saved = line.savedDocument; this.fingerprints.clear();
      for (const shape of this.saved?.shapes ?? []) this.fingerprints.set(shape.id, this.shapeFingerprint(shape));
      this.rootFingerprint = this.saved ? this.documentFingerprint(this.saved) : undefined;
    }
    const current = line.shape ? this.shapeFingerprint(line.shape) : this.documentFingerprint(line.document);
    const baseline = line.shape ? this.fingerprints.get(line.shape.id) : this.rootFingerprint;
    return current === baseline ? '' : '*';
  }

  private shapeFingerprint(shape: Shape): string {
    return JSON.stringify({ attributes: shape.attributes(), text: shape.text, children: shape.children.map(child => this.shapeFingerprint(child)) });
  }
  private documentFingerprint(document: SvgDocument): string {
    return JSON.stringify({ attributes: document.attributes(), children: document.root.children.map(child => this.shapeFingerprint(child)) });
  }
}
