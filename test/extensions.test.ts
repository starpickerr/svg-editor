import test from 'node:test';
import assert from 'node:assert/strict';
import { Assembly } from '../src/host/Assembly.js';
import { PluginHost } from '../src/host/PluginHost.js';
import { SetCommand, Group, Rect, SvgDocument } from '../src/api.js';
import type { AttributeHandler, Shape, Plugin, TreeDecorator } from '../src/api.js';

class MultiAttribute implements AttributeHandler {
  readonly name = 'multi';
  constructor(private readonly fail = false) {}
  handles(_shape: Shape, attr: string): boolean { return attr === 'multi'; }
  apply(_shape: Shape, _attr: string, value: string, document: SvgDocument): void {
    document.find('a').setAttribute('fill', value);
    if (this.fail) throw new Error('partial failure');
    document.find('b').setAttribute('fill', value);
  }
}
class TestDecorator implements TreeDecorator {
  readonly name = 'test-label';
  decorate(): string { return '(test)'; }
}

test('attribute extension is atomic across children; conflicts reject and fallback keeps Phase 1 whitelist', () => {
  const context = new Assembly().context(); const doc = new SvgDocument();
  doc.add(new Rect('a')); doc.add(new Rect('b')); context.editor.load(doc);
  context.editor.execute(new SetCommand('a', 'fill', 'blue'));
  context.editor.execute(new SetCommand('a', 'multi', 'red', [new MultiAttribute()]));
  assert.equal(context.editor.document.find('b').attributes().fill, 'red');
  context.editor.undo(); assert.equal(context.editor.document.find('a').attributes().fill, 'blue');
  assert.equal(context.editor.document.find('b').attributes().fill, undefined);
  const before = context.editor.document.clone();
  assert.throws(() => context.editor.execute(new SetCommand('a', 'multi', 'green', [new MultiAttribute(true)])), /partial failure/);
  assert.deepEqual(context.editor.document, before);
  context.editor.redo(); assert.equal(context.editor.document.find('b').attributes().fill, 'red');
  assert.throws(() => context.editor.execute(new SetCommand('a', 'multi', 'green', [new MultiAttribute(), new MultiAttribute()])), /handler conflict/);
  assert.throws(() => context.editor.execute(new SetCommand('a', 'label', 'no')), /unknown attribute: label/);
});

test('registration publishes all contributions together and seals activation context', () => {
  const host = new PluginHost(); let captured: Parameters<Plugin['activate']>[0];
  class TestPlugin implements Plugin {
    activate(context: Parameters<Plugin['activate']>[0]): void {
      captured = context;
      context.registerDecorator(new TestDecorator()); context.registerAttribute(new MultiAttribute());
    }
  }
  assert.deepEqual(host.activate(new TestPlugin(), { name: 'test', contributes: { decorators: ['test-label'], attributes: ['multi'] } }), []);
  assert.throws(() => captured.registerDecorator(new TestDecorator()), /closed/);
  assert.match(host.activate(new TestPlugin(), { name: 'duplicate' })[0]!, /duplicate registration: decorators\/test-label/);
  assert.equal(host.registry.decorators.length, 1);
});

test('core starts with empty registry, and optional extension defaults leave baseline output intact', () => {
  const host = new PluginHost(); assert.deepEqual(host.registry.shapes, []);
  const assembly = new Assembly();
  assert.equal(assembly.host.registry.shapes.length, 6);
  assert.equal(assembly.host.registry.attributes.length, 0);
  const cli = assembly.session(); cli.execute('init'); cli.execute('create g g');
  assert.deepEqual(cli.execute('tree'), ['svg (800x600)\n└── g#g']);
  assert.deepEqual(cli.execute('stats'), ['error: unknown command: stats']);
  assert.deepEqual(cli.execute('dir'), ['error: unknown command: dir']);
  assert.deepEqual(cli.execute('create box b'), ['error: unknown shape type: box (is the plugin loaded?)']);
});
