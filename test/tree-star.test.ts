import test from 'node:test';
import assert from 'node:assert/strict';
import { ModifiedStar } from '../plugins/tree-star/ModifiedStar.js';
import plugin from '../plugins/tree-star/TreeStarPlugin.js';
import { PluginHost } from '../src/host/PluginHost.js';
import { Editor } from '../src/commands/Editor.js';
import { SvgDocument, Group, Rect, SetCommand, CreateCommand, DeleteCommand } from '../src/api.js';

test('modified-star independently tracks content, save points, undo, ancestors, new nodes and deletion', () => {
  const host = new PluginHost(); assert.deepEqual(host.activate(plugin, { name: 'star', contributes: { decorators: ['modified-star'] } }), []);
  const star = new ModifiedStar(); const editor = new Editor(); const document = new SvgDocument();
  const group = new Group('g'); group.insert(new Rect('r')); document.add(group); editor.load(document);
  const label = (id?: string) => star.decorate({ document: editor.document, savedDocument: editor.savedDocument,
    shape: id ? editor.document.find(id) : undefined });
  assert.equal(label(), ''); assert.equal(label('g'), ''); assert.equal(label('r'), '');
  editor.execute(new SetCommand('r', 'fill', 'red'));
  assert.equal(label('r'), '*'); assert.equal(label('g'), '*'); assert.equal(label(), '*');
  editor.markSaved(); editor.barrier(); assert.equal(label('r'), ''); assert.equal(label('g'), ''); assert.equal(label(), '');
  editor.execute(new SetCommand('r', 'fill', 'blue')); assert.equal(label('r'), '*');
  editor.undo(); assert.equal(label('r'), ''); assert.equal(label('g'), ''); assert.equal(label(), '');
  editor.redo(); assert.equal(label('r'), '*');
  editor.execute(new CreateCommand(new Rect('new'), 'g')); assert.equal(label('new'), '*');
  editor.undo(); editor.undo(); assert.equal(label(), '');
  editor.execute(new DeleteCommand('r')); assert.equal(label('g'), '*'); assert.equal(label(), '*');
  editor.undo(); assert.equal(label(), '');
  const other = new ModifiedStar(); assert.equal(other.decorate({ document: editor.document }), '*');
  assert.equal(label(), '');
});
