import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import ts from 'typescript-ast';

interface FileMetric { path: string; category: string; responsibility: string; lines: number; functions: number; complexity: number; blob: string; }

class Metrics {
  private git(...args: string[]): string { return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 }).trimEnd(); }

  files(ref: string): FileMetric[] {
    return this.git('ls-tree', '-r', '--name-only', ref).split('\n')
      .filter(path => /^(src|plugins|vscode-extension\/src)\/.*\.ts$/.test(path)).map(path => {
        const source = this.git('show', `${ref}:${path}`);
        const ast = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true);
        let functions = 0; let branches = 0;
        const visit = (node: ts.Node): void => {
          if (ts.isFunctionLike(node) && 'body' in node && node.body) functions++;
          if (ts.isIfStatement(node) || ts.isForStatement(node) || ts.isForInStatement(node) || ts.isForOfStatement(node)
            || ts.isWhileStatement(node) || ts.isDoStatement(node) || ts.isCatchClause(node) || ts.isCaseClause(node)
            || ts.isConditionalExpression(node) || (ts.isBinaryExpression(node) &&
              [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(node.operatorToken.kind))) branches++;
          ts.forEachChild(node, visit);
        };
        visit(ast);
        const category = path.startsWith('vscode-extension/') ? 'VSCode'
          : path.startsWith('plugins/') ? '插件' : path.startsWith('src/host/') || path === 'src/main.ts' ? '装配处' : '内核';
        const responsibilities: Record<string, string> = { model: '图形与文档领域行为', commands: '编辑事务与历史',
          svg: 'SVG 读写', cli: '命令交互与文本呈现', extensions: '公开扩展契约与注册', host: '插件装配与加载' };
        const responsibility = path.startsWith('plugins/') ? `${path.split('/')[1]} 插件`
          : path.startsWith('vscode-extension/') ? 'VSCode 标记与符号适配' : responsibilities[path.split('/')[1]!] ?? '公共 API 或程序入口';
        return { path, category, responsibility, lines: source ? source.split('\n').length : 0,
          functions, complexity: functions + branches, blob: this.git('rev-parse', `${ref}:${path}`) };
      });
  }

  run(base: string, target: string, output: string): void {
    const before = this.files(base); const after = this.files(target);
    const sum = (files: FileMetric[], category: string) => files.filter(file => file.category === category)
      .reduce((total, file) => ({ files: total.files + 1, lines: total.lines + file.lines, complexity: total.complexity + file.complexity }),
        { files: 0, lines: 0, complexity: 0 });
    const summary = ['内核', '装配处', '插件', 'VSCode'].map(category => {
      const old = sum(before, category); const next = sum(after, category);
      return { category, before: old, after: next, delta: { files: next.files - old.files, lines: next.lines - old.lines, complexity: next.complexity - old.complexity } };
    });
    const fingerprint = (files: FileMetric[]) => createHash('sha256').update(files.map(file => `${file.path}:${file.blob}`).join('\n')).digest('hex');
    const report = { base: base === 'HEAD' ? 'p2' : base, target: target === 'HEAD' ? 'p2' : target,
      sourceFingerprint: { before: fingerprint(before), after: fingerprint(after) }, summary, before, after };
    mkdirSync(output, { recursive: true });
    writeFileSync(`${output}/metrics.json`, JSON.stringify(report, null, 2) + '\n');
    const rows = summary.map(row => `| ${row.category} | ${row.before.files} → ${row.after.files} | ${row.before.lines} → ${row.after.lines} | ${row.before.complexity} → ${row.after.complexity} (${row.delta.complexity >= 0 ? '+' : ''}${row.delta.complexity}) |`);
    writeFileSync(`${output}/README.md`, `# Git 历史指标\n\n由 \`scripts/Metrics.ts\` 生成，基线 ${report.base}，目标 ${report.target}。\n\n` +
      '| 分类 | 文件数 | 行数 | 圈复杂度 |\n|---|---:|---:|---:|\n' + rows.join('\n') +
      '\n\nCLI 仅包含 src/ 与 plugins/ 运行源码；VSCode 单列。排除测试、脚本、依赖、构建产物。行数为物理行（含空行、注释）；复杂度为有函数体的函数数加 AST 决策节点数（if、循环、catch、非 default case、三元、&&、||、??）。不将接口签名计为函数，不将可选链计为分支。此定义用于一致比较，非第三方工具评分。\n\n' +
      '文件职责与逐文件数字、Git blob 位于 [metrics.json](metrics.json)。生成：`npm run metrics -- final p2`；标签前用 `final HEAD`，报告标签为 p2。只要运行源码指纹一致，交付文档提交不会改变数字，标签后重新生成应逐字节一致。\n');
    console.log(`metrics: ${base} → ${target}, ${after.length} runtime files`);
  }
}

new Metrics().run(process.argv[2] ?? 'final', process.argv[3] ?? 'p2', process.argv[4] ?? 'docs/metrics');
