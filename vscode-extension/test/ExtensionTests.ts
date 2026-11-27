import * as vscode from 'vscode';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SvgFileDecorationProvider } from '../src/SvgFileDecorationProvider.js';

export async function run(): Promise<void> {
  const extension = vscode.extensions.getExtension('svgframe-lab.svg-outline-badge')!;
  await extension.activate();
  const directory = join(extension.extensionPath, 'examples');
  const file = vscode.Uri.file(join(directory, 'example.svg'));
  const before = readFileSync(file.fsPath, 'utf8');
  const badges = new SvgFileDecorationProvider();
  try {
    assert.equal((await badges.provideFileDecoration(file))?.badge, '[]');
    assert.equal(await badges.provideFileDecoration(vscode.Uri.file(join(directory, 'plain.txt'))), undefined);
    assert.equal(await badges.provideFileDecoration(vscode.Uri.file(join(directory, 'folder.svg'))), undefined);
    assert.equal(await badges.provideFileDecoration(vscode.Uri.file(join(directory, 'missing.svg'))), undefined);
    const document = await vscode.workspace.openTextDocument(file);
    await vscode.window.showTextDocument(document);
    const symbols = await vscode.commands.executeCommand<vscode.DocumentSymbol[]>('vscode.executeDocumentSymbolProvider', file);
    assert.equal(symbols![0]!.name, 'svg');
    const rect = symbols![0]!.children[0]!.children[0]!;
    assert.equal(rect.name, 'rect#start'); assert.equal(rect.selectionRange.start.line, 2);
    assert.equal(symbols![0]!.children[0]!.children[1]!.children[0]!.name, 'text');
    await vscode.window.showTextDocument(document, { selection: rect.selectionRange });
    assert.equal(vscode.window.activeTextEditor!.selection.start.line, 2);
    const replace = async (text: string): Promise<void> => {
      const edit = new vscode.WorkspaceEdit();
      edit.replace(file, new vscode.Range(document.positionAt(0), document.positionAt(document.getText().length)), text);
      assert.equal(await vscode.workspace.applyEdit(edit), true);
    };
    await replace(before.replace('id="start"', 'id="updated"'));
    const updated = await vscode.commands.executeCommand<vscode.DocumentSymbol[]>('vscode.executeDocumentSymbolProvider', file);
    assert.equal(updated![0]!.children[0]!.children[0]!.name, 'rect#updated');
    await replace('<svg><g>');
    assert.deepEqual((await vscode.commands.executeCommand('vscode.executeDocumentSymbolProvider', file)) ?? [], []);
    await replace(before);
    assert.equal(document.getText(), before);
    await document.save();
    assert.equal(readFileSync(file.fsPath, 'utf8'), before);
    if (process.env.SVGFRAME_EVIDENCE) writeFileSync(process.env.SVGFRAME_EVIDENCE, JSON.stringify({
      host: vscode.version, extension: extension.id,
      checks: ['SVG badge []', 'plain file and .svg directory undecorated', 'missing file safe',
        'native symbol command hierarchy and unnamed text', 'line 3 selection', 'unsaved edit updates symbols',
        'incomplete XML returns []', 'restored original bytes'], passed: true,
    }, null, 2) + '\n');
  } finally { badges.dispose(); }
}
