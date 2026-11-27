import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, symlinkSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve('.');
const loader = join(root, 'node_modules/tsx/dist/loader.mjs');

function replay(entry: string, cwd: string, input: string, args: string[] = []): string {
  const result = spawnSync(process.execPath, ['--import', loader, entry, ...args], { cwd, input, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr); assert.equal(result.stderr, '');
  return result.stdout;
}

test('Phase 1 transcript and help remain byte-identical to final with optional plugins disabled', () => {
  const directory = mkdtempSync(join(tmpdir(), 'svg-baseline-'));
  try {
    const baseline = join(directory, 'baseline'); const working = join(directory, 'working');
    mkdirSync(baseline); mkdirSync(working);
    execFileSync('tar', ['-xf', '-', '-C', baseline], { input: execFileSync('git', ['archive', 'final']) });
    symlinkSync(join(root, 'node_modules'), join(baseline, 'node_modules'), 'dir');
    const input = readFileSync('doc/transcript/cli-1.txt', 'utf8');
    writeFileSync(join(working, 'other.svg'), readFileSync('doc/transcript/other.svg'));
    const expected = replay(join(baseline, 'src/main.ts'), working, input);
    assert.equal(expected, readFileSync('doc/transcript/cli-1.expected.txt', 'utf8'));
    assert.equal(replay(join(root, 'src/main.ts'), working, input, ['--builtin-only']), expected);
    writeFileSync(join(directory, 'empty.json'), '{"plugins":[]}');
    assert.equal(replay(join(root, 'src/main.ts'), working, input, ['--config', join(directory, 'empty.json')]), expected);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('code and config assemblies have identical plugin order and byte-identical baseline, box and command sessions', async () => {
  const { Assembly } = await import('../src/host/Assembly.js');
  const code = await Assembly.start([]); const config = await Assembly.start(['--config', resolve('plugins.config.json')]);
  assert.deepEqual(code.errors, []); assert.deepEqual(config.errors, []);
  assert.deepEqual(code.host.registry.contributions(), config.host.registry.contributions());
  const directory = mkdtempSync(join(tmpdir(), 'svg-dual-'));
  try {
    mkdirSync(join(directory, 'docs')); mkdirSync(join(directory, 'plugins'));
    writeFileSync(join(directory, '.hidden'), 'hidden'); writeFileSync(join(directory, 'demo.svg'), '<svg/>');
    writeFileSync(join(directory, 'package.json'), '{}');
    writeFileSync(join(directory, 'other.svg'), readFileSync('doc/transcript/other.svg'));
    writeFileSync(join(directory, 'docs/input.svg'), readFileSync('doc/transcript/input.svg'));
    for (const name of ['cli-1', 'box', 'commands']) {
      if (name === 'commands') rmSync(join(directory, 'other.svg'));
      const input = readFileSync(`doc/transcript/${name}.txt`, 'utf8');
      const prepare = () => {
        if (name === 'cli-1') writeFileSync(join(directory, 'demo.svg'), '<svg/>');
        if (name === 'box') rmSync(join(directory, 'flowchart-box.svg'), { force: true });
        if (name === 'commands') rmSync(join(directory, 'docs/output.svg'), { force: true });
      };
      prepare();
      const first = replay(join(root, 'src/main.ts'), directory, input);
      prepare();
      const second = replay(join(root, 'src/main.ts'), directory, input, ['--config', join(root, 'plugins.config.json')]);
      assert.equal(first, second, name);
      assert.equal(first, readFileSync(`doc/transcript/${name}.plugins.expected.txt`, 'utf8'), name);
      prepare();
      const compiled = spawnSync(process.execPath, [join(root, 'dist/src/main.js'), '--config', join(root, 'dist/plugins.config.json')],
        { cwd: directory, input, encoding: 'utf8' });
      assert.equal(compiled.status, 0, compiled.stderr); assert.equal(compiled.stderr, ''); assert.equal(compiled.stdout, first);
      if (name === 'box') {
        assert.match(first, /g#n2 \(box\) \*/);
        assert.match(first, /"处理数据 v2"/);
        const xml = readFileSync(join(directory, 'flowchart-box.svg'), 'utf8');
        assert.match(xml, /data-kind="box"/); assert.match(xml, /x="520" y="100"/);
        rmSync(join(directory, 'flowchart-box.svg'));
      }
      if (name === 'cli-1') rmSync(join(directory, 'demo.svg'));
      // Restore the same direct children before the directory transcript.
      if (name === 'box') writeFileSync(join(directory, 'demo.svg'), '<svg/>');
      if (name === 'commands') {
        const lists = first.match(/\[DIR\]  docs\n\[DIR\]  plugins\n\[FILE\]  \.hidden\n\[FILE\]  demo.svg\n\[FILE\]  package.json/g);
        assert.equal(lists?.length, 4);
      }
    }
  } finally { rmSync(directory, { recursive: true, force: true }); }
});
