import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('metrics reads historical source lines and AST decisions, keeping VSCode outside CLI totals', () => {
  const output = mkdtempSync(join(tmpdir(), 'svg-metrics-'));
  try {
    execFileSync(process.execPath, ['--import', 'tsx', 'scripts/Metrics.ts', 'final', 'HEAD', output]);
    const report = JSON.parse(readFileSync(join(output, 'metrics.json'), 'utf8'));
    const rect = report.before.find((file: { path: string }) => file.path === 'src/model/Rect.ts');
    const source = execFileSync('git', ['show', 'final:src/model/Rect.ts'], { encoding: 'utf8' });
    assert.equal(rect.lines, source.match(/\n/g)!.length);
    assert.equal(rect.functions, 2); assert.equal(rect.complexity, 2);
    assert.equal(rect.category, '内核');
    assert.equal(report.after.find((file: { path: string }) => file.path === 'vscode-extension/src/SvgOutlineParser.ts').category, 'VSCode');
    assert.equal(report.after.find((file: { path: string }) => file.path === 'plugins/dir/DirCommand.ts').category, '插件');
    assert.equal(report.after.some((file: { path: string }) => file.path.startsWith('test/') || file.path.startsWith('node_modules/')), false);
  } finally { rmSync(output, { recursive: true, force: true }); }
});
