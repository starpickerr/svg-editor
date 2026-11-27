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
        const source = execFileSync('git', ['show', `${ref}:${path}`], { encoding: 'utf8' });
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
        const responsibilities: Record<string, string> = {
          api: '插件公共 API 导出', main: '启动装配与 REPL 生命周期', Shape: '图形抽象、样式与多态操作',
          GeometryShape: '数值几何字段、移动与缩放', Group: '有序子树与容器统一操作', SvgDocument: '画布、全局 id 与层级编辑',
          Rect: '矩形领域图形', Circle: '圆领域图形', Ellipse: '椭圆领域图形', Line: '线段领域图形', Text: '文本内容与坐标',
          ShapeFactory: '注册类型的创建与读回恢复', Values: '标识、参数和数值约束',
          EditCommand: '文档副本事务与前后快照', Editor: '当前文档、保存点及 undo/redo 历史',
          CreateCommand: '创建子树编辑事务', DeleteCommand: '删除子树编辑事务', MoveCommand: '平移编辑事务',
          ScaleCommand: '缩放编辑事务', SetCommand: '属性处理器分派、冲突与默认白名单',
          GroupCommand: '收编成组编辑事务', UngroupCommand: '解组编辑事务', AddToCommand: '归属迁移编辑事务', ReorderCommand: '同级绘制顺序编辑事务',
          SvgCodec: 'XML 解析、全局 id 检查与序列化', SvgFileStore: '文件读入与原子保存',
          Arguments: '命令参数数量与数值读取', CliSession: '行输入分词与错误输出', CommandRouter: '注册命令分发与结果契约',
          TextRenderer: '树、属性明细和独立标签组合', Tokenizer: '引号、转义与注释分词',
          AttributeHandler: '领域属性处理契约', Command: 'CLI 命令扩展契约', CommandContext: '插件公开服务端口',
          ExtensionRegistry: '扩展注册、结构验证与原子安装', Plugin: '插件、清单和暂存注册上下文契约',
          ShapeProvider: '图形创建与恢复契约', TreeDecorator: '结构树单行标签契约',
          Assembly: '内置能力与配置装配', CodePlugins: '仅方式 A 使用的可选插件组合根', PluginHost: '暂存激活、清单对照与回滚', PluginLoader: '通用模块解析与配置加载',
          BuiltinCommand: '内置 CLI 行为的命令对象', BuiltinCommands: '原有命令表、参数与文件路径语义',
          BuiltinCommandsPlugin: '注册原有命令表', BuiltinShapeProvider: '标准领域图形的创建适配', BuiltinShapesPlugin: '注册六种标准图形',
          DirCommand: '目录命令、排序和用户错误', DirectoryAccess: '目录访问目标接口', NodeDirectoryAdapter: 'Node 文件系统对象适配器', DirPlugin: '装配并注册 dir',
          Box: '复合图形模板与必要部件保护', BoxProvider: 'box 创建与结构验证读回', BoxAttributes: 'box fill 和 label 领域语义',
          BoxTypeLabel: 'box 树行的类型标签', BoxPlugin: '注册 box 图形、属性和标签',
          StatsCommand: '深度优先叶子与容器统计', StatsPlugin: '注册 stats', ModifiedStar: '保存点内容指纹与祖先脏标签', TreeStarPlugin: '注册独立星号标签',
          SvgOutlineParser: 'XML 源码偏移与嵌套符号树', SvgSymbolProvider: '源位置树适配为 VSCode 文档符号',
          SvgFileDecorationProvider: 'SVG 文件装饰与文件系统变更刷新', extension: 'VSCode 扩展激活和订阅注册',
        };
        const symbol = path.split('/').at(-1)!.replace(/\.ts$/, '');
        const responsibility = responsibilities[symbol] ?? symbol;
        return { path, category, responsibility, lines: source ? source.split('\n').length - Number(source.endsWith('\n')) : 0,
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
