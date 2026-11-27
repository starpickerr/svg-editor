import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PluginLoader } from '../src/host/PluginLoader.js';
import { PluginHost } from '../src/host/PluginHost.js';

const command = `class Probe { name = 'probe'; syntax = 'probe'; requiresDocument = false; run() { return ['ok']; } }`;

test('loader handles missing modules, missing default, manifest mismatch, activation failure and continues in order', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'svg-loader-'));
  try {
    const fixture = (name: string, source: string, contributes = {}) => {
      const path = join(directory, name); mkdirSync(path);
      writeFileSync(join(path, 'package.json'), JSON.stringify({ name, type: 'module', main: 'index.mjs', contributes }));
      writeFileSync(join(path, 'index.mjs'), source); return `./${name}`;
    };
    fixture('no-default', 'export const value = 1;');
    fixture('mismatch', `${command}; export default new class { activate(c) { c.registerCommand(new Probe()); } }`, { decorators: ['probe'] });
    fixture('throws', `${command}; export default new class { activate(c) { c.registerCommand(new Probe()); throw new Error('boom'); } }`, { commands: ['probe'] });
    fixture('transitive', `import './missing-dependency.mjs'; export default {};`);
    fixture('evaluation', `throw new Error('evaluation boom'); export default {};`);
    fixture('good', `${command}; export default new class { activate(c, o) { const p = new Probe(); p.syntax = o.syntax; c.registerCommand(p); } }`, { commands: ['probe'] });
    const config = join(directory, 'plugins.config.json');
    writeFileSync(config, JSON.stringify({ plugins: [
      { module: './disabled', enabled: false }, { module: './missing' }, { module: './no-default' },
      { module: './mismatch' }, { module: './throws' }, { module: './transitive' }, { module: './evaluation' },
      { module: './good', options: { syntax: 'probe <from-options>' } },
    ] }));
    const host = new PluginHost(); const errors = await new PluginLoader(host).loadConfig(config);
    assert.equal(errors.length, 6);
    assert.equal(errors[0], 'error: plugin not found: ./missing');
    assert.equal(errors[1], 'error: plugin has no default export: ./no-default');
    assert.match(errors[2]!, /^error: plugin manifest mismatch: mismatch \(declared: /);
    assert.equal(errors[3], 'error: plugin failed to activate: throws (boom)');
    assert.match(errors[4]!, /^error: plugin failed to activate: transitive \(/);
    assert.equal(errors[5], 'error: plugin failed to activate: evaluation (evaluation boom)');
    assert.deepEqual(host.registry.commands.map(c => [c.name, c.syntax]), [['probe', 'probe <from-options>']]);
    assert.deepEqual(host.registry.decorators, []);
    assert.deepEqual(await new PluginLoader(host).load('./good', directory, { syntax: 'duplicate' }), ['error: duplicate registration: commands/probe']);
    assert.equal(host.registry.commands[0]!.syntax, 'probe <from-options>');
    for (const bad of ['{', '{}', '{"plugins":null}', '{"plugins":[{"module":"x","enabled":"false"}]}', '{"plugins":[{"module":"x"},null]}']) {
      writeFileSync(config, bad);
      assert.deepEqual(await new PluginLoader(host).loadConfig(config), ['error: invalid plugin config']);
    }
    assert.equal(host.registry.commands.length, 1);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('both loading paths reject duplicate staged entries and roll back every category', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'svg-duplicate-'));
  try {
    const source = `${command}; export default new class { activate(c) {
      c.registerDecorator(new class { name = 'new-label'; decorate() { return '*'; } });
      c.registerCommand(new Probe()); c.registerCommand(new Probe()); } }`;
    writeFileSync(join(directory, 'package.json'), JSON.stringify({ name: 'duplicate', type: 'module', main: 'index.mjs' }));
    writeFileSync(join(directory, 'index.mjs'), source);
    const host = new PluginHost(); const loader = new PluginLoader(host);
    assert.deepEqual(await loader.load(directory, directory), ['error: duplicate registration: commands/probe']);
    assert.deepEqual(host.registry.commands, []); assert.deepEqual(host.registry.decorators, []);
    const plugin = (await import(join(directory, 'index.mjs'))).default;
    assert.deepEqual(host.activate(plugin, { name: 'duplicate' }), ['error: duplicate registration: commands/probe']);
    assert.deepEqual(host.registry.decorators, []);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('stats and dir can each be enabled alone; disabled commands disappear from help and dispatch', async () => {
  const { Assembly } = await import('../src/host/Assembly.js');
  const { resolve } = await import('node:path');
  const directory = mkdtempSync(join(tmpdir(), 'svg-toggle-'));
  try {
    const config = join(directory, 'plugins.config.json');
    for (const enabled of ['stats', 'dir']) {
      writeFileSync(config, JSON.stringify({ plugins: ['stats', 'dir'].map(name => ({
        module: resolve('plugins', name), enabled: name === enabled,
      })) }));
      const assembly = await Assembly.start(['--config', config]); assert.deepEqual(assembly.errors, []);
      const cli = assembly.session();
      if (enabled === 'dir') assert.match(cli.execute('dir').join('\n'), /\[DIR\]  plugins/);
      cli.execute('init');
      const help = cli.execute('help')[0]!;
      assert.match(help, new RegExp(`^${enabled}$`, 'm'));
      const disabled = enabled === 'stats' ? 'dir' : 'stats';
      assert.doesNotMatch(help, new RegExp(`^${disabled}$`, 'm'));
      assert.deepEqual(cli.execute(disabled), [`error: unknown command: ${disabled}`]);
      if (enabled === 'stats') { cli.execute('init'); assert.deepEqual(cli.execute('stats'), ['(total 0, containers 0)']); }
      else assert.match(cli.execute('dir').join('\n'), /\[DIR\]  plugins/);
    }
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('builtin-only and config startup never evaluate statically assembled optional packages', async () => {
  const { spawnSync } = await import('node:child_process');
  const directory = mkdtempSync(join(tmpdir(), 'svg-no-optional-'));
  try {
    const path = join(directory, 'empty.json'); writeFileSync(path, '{"plugins":[]}');
    for (const args of [['--builtin-only'], ['--config', path]]) {
      const result = spawnSync(process.execPath, ['--import', 'tsx', 'src/main.ts', ...args], {
        input: 'init\n', encoding: 'utf8', env: { ...process.env, NODE_DEBUG: 'esm' },
      });
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, /canvas 800x600 created/);
      assert.doesNotMatch(result.stderr, /plugins\/(stats|dir|shape-box|tree-star)\//);
    }
  } finally { rmSync(directory, { recursive: true, force: true }); }
});
