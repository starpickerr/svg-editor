import { DOMParser } from '@xmldom/xmldom';

export interface SvgSymbol {
  readonly name: string;
  readonly start: number;
  readonly selectionEnd: number;
  end: number;
  readonly children: SvgSymbol[];
}

export class SvgOutlineParser {
  parse(xml: string): SvgSymbol[] {
    try {
      const dom = new DOMParser({ onError: (_level, message) => { throw new Error(message); } })
        .parseFromString(xml, 'image/svg+xml');
      if (dom.documentElement?.localName !== 'svg' || dom.doctype) return [];
      const elements = Array.from(dom.getElementsByTagName('*'));
      const roots: SvgSymbol[] = []; const stack: SvgSymbol[] = [];
      let index = 0;
      // XML is validated above; this scan preserves source offsets, including quoted > and comments.
      const tags = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<\/?[A-Za-z_][\w:.-]*(?:"[^"]*"|'[^']*'|[^'">])*>/g;
      for (const match of xml.matchAll(tags)) {
        const token = match[0]; const start = match.index!;
        if (/^<[!?]/.test(token)) continue;
        if (token.startsWith('</')) { stack.pop()!.end = start + token.length; continue; }
        const element = elements[index++]!;
        const id = element.getAttribute('id');
        const name = element.tagName + (id ? `#${id}` : '');
        const tagLength = /^<([^\s/>]+)/.exec(token)![1]!.length;
        const node: SvgSymbol = { name, start, selectionEnd: start + 1 + tagLength,
          end: start + token.length, children: [] };
        (stack.at(-1)?.children ?? roots).push(node);
        if (!/\/\s*>$/.test(token)) stack.push(node);
      }
      return stack.length || index !== elements.length ? [] : roots;
    } catch { return []; }
  }
}
