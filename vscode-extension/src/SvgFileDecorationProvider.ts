import * as vscode from 'vscode';

export class SvgFileDecorationProvider implements vscode.FileDecorationProvider, vscode.Disposable {
  private readonly changes = new vscode.EventEmitter<vscode.Uri>();
  readonly onDidChangeFileDecorations = this.changes.event;
  private readonly watcher = vscode.workspace.createFileSystemWatcher('**/*.svg');
  private readonly listeners = [
    this.watcher.onDidCreate(uri => this.changes.fire(uri)),
    this.watcher.onDidDelete(uri => this.changes.fire(uri)),
    this.watcher.onDidChange(uri => this.changes.fire(uri)),
  ];

  async provideFileDecoration(uri: vscode.Uri): Promise<vscode.FileDecoration | undefined> {
    if (!uri.path.endsWith('.svg')) return undefined;
    try {
      const stat = await vscode.workspace.fs.stat(uri);
      if ((stat.type & vscode.FileType.File) === 0 || (stat.type & vscode.FileType.Directory) !== 0) return undefined;
      return { badge: '[]', tooltip: 'SVG file', propagate: false };
    } catch { return undefined; }
  }

  dispose(): void {
    for (const listener of this.listeners) listener.dispose();
    this.watcher.dispose(); this.changes.dispose();
  }
}
