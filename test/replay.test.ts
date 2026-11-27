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
