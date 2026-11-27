import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { DirCommand } from '../plugins/dir/DirCommand.js';
import { NodeDirectoryAdapter } from '../plugins/dir/NodeDirectoryAdapter.js';
import type { DirectoryAccess, DirectoryEntry } from '../plugins/dir/DirectoryAccess.js';
import { Arguments, SvgDocument, Rect, CreateCommand } from '../src/api.js';
import { Editor } from '../src/commands/Editor.js';
import { CommandRouter } from '../src/cli/CommandRouter.js';
import { CliSession } from '../src/cli/CliSession.js';
import type { CommandContext } from '../src/api.js';
import { PluginHost } from '../src/host/PluginHost.js';
import plugin from '../plugins/dir/DirPlugin.js';

class FakeDirectory implements DirectoryAccess {
  constructor(private readonly entries: readonly DirectoryEntry[], private readonly fail = false) {}
  currentDirectory(): string { return '/fixed'; }
  list(path: string): readonly DirectoryEntry[] { assert.equal(path, '/fixed'); if (this.fail) throw new Error('denied'); return this.entries; }
}

test('dir sorts fake entries stably, includes hidden files, handles empty and failed directories, rejects args', () => {
  const entries: DirectoryEntry[] = [{ name: 'z', kind: 'FILE' }, { name: 'b', kind: 'DIR' }, { name: '.hidden', kind: 'FILE' },
    { name: 'a', kind: 'DIR' }, { name: 'a', kind: 'FILE' }, { name: '.', kind: 'DIR' }, { name: '..', kind: 'DIR' }];
  const args = new Arguments([]);
  const expected = ['[DIR]  a', '[DIR]  b', '[FILE]  .hidden', '[FILE]  a', '[FILE]  z'];
  assert.deepEqual(new DirCommand(new FakeDirectory(entries)).run(args), expected);
  assert.deepEqual(new DirCommand(new FakeDirectory([...entries].reverse())).run(args), expected);
  assert.deepEqual(new DirCommand(new FakeDirectory([])).run(args), ['(empty directory)']);
  assert.throws(() => new DirCommand(new FakeDirectory([], true)).run(args), /^Error: cannot read directory: \/fixed$/);
  assert.throws(() => new DirCommand(new FakeDirectory([])).run(new Arguments(['bad'])), /invalid arguments/);
});

test('real Node adapter lists only direct entries without following symlinks', () => {
  const path = mkdtempSync(join(tmpdir(), 'svg-dir-'));
  try {
    mkdirSync(join(path, 'docs')); writeFileSync(join(path, 'docs', 'nested'), 'nested');
    writeFileSync(join(path, '.hidden'), 'hidden'); writeFileSync(join(path, 'demo.svg'), '<svg/>');
    symlinkSync(join(path, 'docs'), join(path, 'link'));
    const adapter = new NodeDirectoryAdapter();
    assert.equal(adapter.currentDirectory(), process.cwd());
    const access: DirectoryAccess = { currentDirectory: () => path, list: p => adapter.list(p) };
    assert.deepEqual(new DirCommand(access).run(new Arguments([])), ['[DIR]  docs', '[FILE]  .hidden', '[FILE]  demo.svg', '[LINK]  link']);
    assert.throws(() => adapter.list(join(path, 'missing')));
  } finally { rmSync(path, { recursive: true, force: true }); }
});

test('dir needs no document and success/failure preserve document, saved point and both history stacks', () => {
  const host = new PluginHost(); assert.deepEqual(host.activate(plugin, { name: 'dir', contributes: { commands: ['dir'] } }), []);
  const editor = new Editor(); const context = { editor } as unknown as CommandContext;
  const success = new CliSession(new CommandRouter([new DirCommand(new FakeDirectory([]))], context));
  const failure = new CliSession(new CommandRouter([new DirCommand(new FakeDirectory([], true))], context));
  assert.deepEqual(success.execute('dir'), ['(empty directory)']);
  assert.deepEqual(failure.execute('dir'), ['error: cannot read directory: /fixed']);
  editor.load(new SvgDocument()); editor.execute(new CreateCommand(new Rect('a'))); editor.undo();
  const before = editor.document.clone(); const saved = editor.savedDocument;
  for (const session of [success, failure]) session.execute('dir');
  assert.deepEqual(editor.document, before); assert.equal(editor.savedDocument, saved);
  editor.redo(); assert.equal(editor.document.find('a').id, 'a');
  for (const session of [success, failure]) session.execute('dir');
  editor.undo(); assert.equal(editor.document.shapes.length, 0);
  assert.equal(process.cwd(), new NodeDirectoryAdapter().currentDirectory());
});
