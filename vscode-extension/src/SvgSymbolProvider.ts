import * as vscode from 'vscode';
import { SvgOutlineParser } from './SvgOutlineParser.js';
import type { SvgSymbol } from './SvgOutlineParser.js';

export class SvgSymbolProvider implements vscode.DocumentSymbolProvider {
  private readonly parser = new SvgOutlineParser();

  provideDocumentSymbols(document: vscode.TextDocument): vscode.DocumentSymbol[] {
    const convert = (node: SvgSymbol): vscode.DocumentSymbol => {
      const symbol = new vscode.DocumentSymbol(node.name, '', vscode.SymbolKind.Object,
        new vscode.Range(document.positionAt(node.start), document.positionAt(node.end)),
        new vscode.Range(document.positionAt(node.start + 1), document.positionAt(node.selectionEnd)));
      symbol.children = node.children.map(convert);
      return symbol;
    };
    return this.parser.parse(document.getText()).map(convert);
  }
}
