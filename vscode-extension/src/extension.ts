import * as vscode from 'vscode';
import { SvgFileDecorationProvider } from './SvgFileDecorationProvider.js';
import { SvgSymbolProvider } from './SvgSymbolProvider.js';

export function activate(context: vscode.ExtensionContext): void {
  const decorations = new SvgFileDecorationProvider();
  context.subscriptions.push(decorations, vscode.window.registerFileDecorationProvider(decorations),
    vscode.languages.registerDocumentSymbolProvider({ scheme: 'file', pattern: '**/*.svg' }, new SvgSymbolProvider()));
}
