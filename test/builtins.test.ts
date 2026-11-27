import test from 'node:test';
import assert from 'node:assert/strict';
import { PluginHost } from '../src/host/PluginHost.js';
import shapes from '../plugins/builtin-shapes/BuiltinShapesPlugin.js';
import commands from '../plugins/builtin-commands/BuiltinCommandsPlugin.js';
import { ShapeFactory } from '../src/model/ShapeFactory.js';
import { Arguments, SvgDocument } from '../src/api.js';
import { Editor } from '../src/commands/Editor.js';
import type { CommandContext } from '../src/api.js';

test('built-in shape providers independently register all six types', () => {
  const host = new PluginHost();
  assert.deepEqual(host.activate(shapes, { name: 'builtins', contributes: { shapes: ['rect', 'circle', 'ellipse', 'line', 'text', 'g'] } }), []);
  const factory = new ShapeFactory(host.registry.shapes);
  assert.equal(factory.create('rect', 'r', ['1', '2', '3', '4']).attributes().width, '3');
  assert.equal(factory.create('g', 'g', []).isContainer, true); assert.equal(factory.syntaxes().length, 6);
});

test('built-in commands independently activate against public context ports', () => {
  const host = new PluginHost();
  commands.activate(host.registry);
  const editor = new Editor(); const context = { editor } as unknown as CommandContext;
  const init = host.registry.commands.find(command => command.name === 'init')!;
  assert.deepEqual(init.run(new Arguments([]), context), ['canvas 800x600 created']);
  assert.equal(editor.document instanceof SvgDocument, true); assert.equal(host.registry.commands.length, 19);
});
