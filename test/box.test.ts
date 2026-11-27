import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxProvider } from '../plugins/shape-box/BoxProvider.js';
import { BoxAttributes } from '../plugins/shape-box/BoxAttributes.js';
import { BoxTypeLabel } from '../plugins/shape-box/BoxTypeLabel.js';
import { Box } from '../plugins/shape-box/Box.js';
import plugin from '../plugins/shape-box/BoxPlugin.js';
import { Editor } from '../src/commands/Editor.js';
import { SvgCodec } from '../src/svg/SvgCodec.js';
import { ShapeFactory } from '../src/model/ShapeFactory.js';
import { SvgDocument, Group, Rect, Text, CreateCommand, SetCommand, DeleteCommand, AddToCommand, GroupCommand, UngroupCommand } from '../src/api.js';
import type { Shape, ShapeProvider } from '../src/api.js';
import { PluginHost } from '../src/host/PluginHost.js';

// Local providers are test doubles; the box package does not need any other plugin to run.
class LocalProvider implements ShapeProvider {
  readonly syntax = '';
  constructor(readonly name: string, private readonly Constructor: new (id: string) => Shape) {}
  create(id: string): Shape { return new this.Constructor(id); }
}
const provider = new BoxProvider();
const make = (id: string) => provider.create(id, ['120', '100', '160', '60', '开始']);
const factory = (withBox = true) => new ShapeFactory([
  new LocalProvider('g', Group), new LocalProvider('rect', Rect), new LocalProvider('text', Text), ...(withBox ? [provider] : []),
]);

test('box registers its three extensions and supports nested composite operations and single-unit fill/label history', () => {
  const host = new PluginHost(); assert.deepEqual(host.activate(plugin, { name: 'box', contributes: {
    shapes: ['box'], attributes: ['box-attributes'], decorators: ['box-type-label'],
  } }), []);
  const box = make('n'); const nested = make('nested'); box.insert(nested);
  box.move(0, 100); assert.equal(box.children[0]!.attributes().y, '200');
  assert.equal(nested.children[1]!.attributes().y, '235'); box.scale(2);
  assert.equal(box.children[0]!.attributes().width, '320');
  const editor = new Editor(); editor.load(new SvgDocument()); editor.execute(new CreateCommand(box));
  const handlers = [new BoxAttributes()];
  for (const [attr, value, part, key, original] of [
    ['fill', '#f5a623', 'n-rect', 'fill', '#4a90d9'], ['label', '处理数据 v2', 'n-label', 'text', '开始'],
  ]) {
    editor.execute(new SetCommand('n', attr!, value!, handlers));
    const get = () => key === 'text' ? editor.document.find(part!).text : editor.document.find(part!).attributes()[key!];
    assert.equal(get(), value); editor.undo(); assert.equal(get(), original); editor.redo(); assert.equal(get(), value);
  }
  assert.equal(new BoxTypeLabel().decorate({ document: editor.document, shape: editor.document.find('n') }), '(box)');
  assert.equal(new BoxTypeLabel().decorate({ document: editor.document, shape: new Group('g') }), '');
  editor.execute(new DeleteCommand('n')); assert.equal(editor.document.shapes.length, 0); editor.undo();
  assert.ok(editor.document.find('nested') instanceof Box);
});

test('box round-trips with provider, downgrades without it, rejects invalid structure and duplicate ids', () => {
  const codec = new SvgCodec(factory()); const document = new SvgDocument(); document.add(make('n'));
  const xml = codec.serialize(document); assert.match(xml, /data-kind="box"/);
  assert.ok(codec.parse(xml).document.find('n') instanceof Box);
  const fallback = new SvgCodec(factory(false)).parse(xml).document;
  assert.ok(!(fallback.find('n') instanceof Box)); assert.equal(fallback.find('n-rect').attributes().width, '160');
  assert.equal(codec.serialize(codec.parse(xml).document), xml);
  for (const bad of [
    '<svg><g id="n" data-kind="box"/></svg>',
    '<svg><g id="n" data-kind="box"><text id="n-rect"/><text id="n-label"/></g></svg>',
    '<svg><g id="n" data-kind="box"><rect id="n-rect"/><text id="n-label"/><rect id="n-rect"/></g></svg>',
    '<svg><rect id="n" data-kind="box"/></svg>',
  ]) assert.throws(() => codec.parse(bad));
});

test('box derived ids and required parts remain atomic across delete, move membership, grouping and ungroup', () => {
  const editor = new Editor(); const document = new SvgDocument(); document.add(new Rect('n-label')); editor.load(document);
  assert.throws(() => editor.execute(new CreateCommand(make('n'))), /id already exists: n-label/);
  assert.deepEqual(editor.document.shapes.map(s => s.id), ['n-label']);
  const clean = new SvgDocument(); clean.add(make('n')); clean.add(new Group('outside')); clean.add(new Rect('r')); editor.load(clean);
  const before = new SvgCodec(factory()).serialize(editor.document);
  for (const command of [new DeleteCommand('n-rect'), new AddToCommand('outside', 'n-label'),
    new GroupCommand('parts', ['r', 'n-rect']), new UngroupCommand('n')]) {
    assert.throws(() => editor.execute(command), /cannot detach required part|cannot ungroup composite/);
    assert.equal(new SvgCodec(factory()).serialize(editor.document), before);
  }
  editor.execute(new AddToCommand('n', 'outside'));
  assert.equal(editor.document.parentOf(editor.document.find('outside')).id, 'n');
});
