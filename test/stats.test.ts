import test from 'node:test';
import assert from 'node:assert/strict';
import { StatsCommand } from '../plugins/stats/StatsCommand.js';
import { Arguments, Group, Rect, Circle, Text, SvgDocument } from '../src/api.js';
import type { CommandContext } from '../src/api.js';
import { PluginHost } from '../src/host/PluginHost.js';
import plugin from '../plugins/stats/StatsPlugin.js';

test('stats independently registers and counts depth-first leaves in first-seen order, including empty containers', () => {
  const host = new PluginHost(); assert.deepEqual(host.activate(plugin, { name: 'stats', contributes: { commands: ['stats'] } }), []);
  const document = new SvgDocument(); const context = { editor: { document } } as CommandContext;
  const command = new StatsCommand(); const args = new Arguments([]);
  assert.deepEqual(command.run(args, context), ['(total 0, containers 0)']);
  const group = new Group('g'); group.insert(new Text('t')); group.insert(new Rect('r')); document.add(group);
  document.add(new Circle('c')); document.add(new Text('t2')); document.add(new Group('empty'));
  const before = document.clone();
  assert.deepEqual(command.run(args, context), ['text: 2  rect: 1  circle: 1  (total 4, containers 2)']);
  assert.deepEqual(document, before);
  assert.throws(() => command.run(new Arguments(['bad']), context), /invalid arguments/);
});
