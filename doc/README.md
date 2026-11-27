# SVG 编辑器：Phase 1 → Phase 2

仓库：[starpickerr/svg-editor](https://github.com/starpickerr/svg-editor)。Phase 1 基线为不可移动的 `final`；本次任务原文为 [phase_cli_2.md](../pj1-phase2/phase_cli_2.md)，Phase 1 原文按课程材料保留在本地 `.agents/tasks/phase_cli_1.md`。历史设计与验收报告可在 `final:doc/README.md` 查阅。

## 运行与验证

```bash
npm ci
npm run check
npm run build
npm test
npm run build:extension
npm run cli                                  # A：代码装配，启用全部本阶段插件
npm run cli -- --config plugins.config.json  # B：配置装配，同一组插件和顺序
npm run cli -- --builtin-only                # Phase 1：仅六种图形和原有命令
node dist/src/main.js --config dist/plugins.config.json
```

Node.js ≥22。`npm test` 包含真实 CLI 进程回放，须先构建；测试不改动项目示例或日常文件，仅使用临时目录。插件可以独立验证：`node --import tsx --test test/box.test.ts`，同理替换为 `stats`、`dir`、`tree-star`、`builtins`。VSCode 宿主测试与启动方式见 [扩展说明](../vscode-extension/README.md)。

默认内置能力通过两个插件包装配，不受配置文件控制；可选插件互相独立。空 `plugins` 数组与 `--builtin-only` 都只提供 Phase 1；未加载 `stats`/`dir` 时执行返回 `error: unknown command: <name>`，未加载 box 时创建返回 `error: unknown shape type: box (is the plugin loaded?)`，未加载树标签时输出无附加标签。

## 架构与依赖方向

Phase 1 的 Command、Composite、文档副本编辑和文件原子替换保持不变。原先命令表与类型构造表固定在内核；现在内核只消费注册的接口对象，宿主决定实现集合。

| 模块 | 职责与依赖 |
|---|---|
| `src/model/` | 公开领域对象、几何、Composite、全局 id、不变量；ShapeFactory 消费 ShapeProvider，不枚举类型名 |
| `src/commands/` | EditCommand 快照事务及 Editor 历史；SetCommand 消费 AttributeHandler |
| `src/svg/` | XML 与领域对象转换、原子文件替换；读回通过 ShapeFactory.restore 分派 data-kind |
| `src/cli/` | 分词、参数、CommandRouter、树显示；消费 Command 和 TreeDecorator，无具体插件导入 |
| `src/extensions/` | 四个接口、公开服务端口、PluginContext 与 ExtensionRegistry |
| `src/api.ts` | 插件公开入口：领域类型、可复用编辑命令、扩展接口；不导出宿主或内核服务实现 |
| `src/host/`、`src/main.ts` | 组合根、注册事务与配置加载；允许依赖具体实现，内核不得反向依赖 |
| `plugins/*` | 以类实现接口，只导入公共 API 和包内模块；dir 另外依赖 Node 标准库 |
| `vscode-extension/` | 独立的文件装饰与源码符号适配；不依赖 CLI 或其插件 |

标准 SVG 领域类 Rect/Text 等仍是公开模型，六个类型的创建入口由 builtin-shapes 注册；这些领域对象不是宿主或注册实现。Box 可复用它们而不依赖 builtin-shapes 插件。具体内置 CLI 命令表已移到 builtin-commands。

重构前后 PlantUML 源文件：[before](architecture-before.puml)、[after](architecture-after.puml)。

```plantuml
@startuml
component "Phase 1 main" as M
component "CLI (fixed command table)" as C
component "Editor / SVG" as E
component "Model (fixed type table)" as D
M --> C
C --> E
C --> D
E --> D
@enduml
```

```plantuml
@startuml
component "Phase 2 Assembly / Loader" as A
component "Kernel (registry + four ports)" as K
component "Plugins" as P
component "Public domain API" as D
A --> K
A --> P : code or module string
P --> D
P ..> K : implements ports
K --> D
@enduml
```

设计模式：Command 分为“可调用 CLI 命令接口”和“可撤销编辑事务”；Composite 用相同 move/scale/delete 接口操作叶子和容器；dir 的 NodeDirectoryAdapter 是对象适配器；树渲染按注册顺序组合独立标签对象。后者实现可组合的附加呈现行为，但没有把整个 Renderer 包成相同接口的递归装饰链，不能仅凭命名认定为经典 GoF Decorator。OCP 的证据是接入提交的实际差异，见后文。

## 扩展点清单

注册一律经 PluginContext 的 `registerShape/registerCommand/registerDecorator/registerAttribute`。注册名在同类中唯一，不同类别可同名。

| 接口 / 职责 | 内核调用位置（文件、函数） | 实现 | 禁用可选实现时 | 契约失败 |
|---|---|---|---|---|
| ShapeProvider：name、syntax、create、可选 restore | `src/model/ShapeFactory.ts` 的 create、restore、syntaxes；`src/svg/SvgCodec.ts` 的 readShape | BuiltinShapeProvider 六实例、BoxProvider | 六种原有图形；未知 data-kind 保持普通 SVG 领域类型 | 缺失类型报 unknown shape type；返回非 Shape 或错误 id 报 invalid shape provider result；validate 抛错拒绝整条创建/读入 |
| Command：name、syntax、requiresDocument、run | `src/cli/CommandRouter.ts` 的 execute | BuiltinCommand、StatsCommand、DirCommand | 原有命令与 help 顺序不变 | 未注册报 unknown command；参数由插件验证；run 抛错交由 CliSession 输出一行 error；非字符串数组报 invalid command result |
| TreeDecorator：name、decorate(TreeLine) | `src/cli/TextRenderer.ts` 的 line，由 tree/children 调用 | BoxTypeLabel、ModifiedStar | 原树输出逐字节不变 | 非字符串或多行标签报 invalid tree decorator result；插件抛错以 error 输出，文档和历史不变 |
| AttributeHandler：name、handles、apply | `src/commands/SetCommand.ts` 的 apply | BoxAttributes（fill、label） | 图形自身的 Phase 1 属性白名单 | 多命中报 attribute handler conflict；apply 失败不回退，丢弃副本；无人处理未知属性报 unknown attribute |

接口文件分别位于 `src/extensions/ShapeProvider.ts`、`Command.ts`、`TreeDecorator.ts`、`AttributeHandler.ts`。运行时注册检查方法、名称、syntax、requiresDocument 等基本结构，清单校验名称集合。`handles` 和 `decorate` 必须只读，插件不得私自修改文档、保存点或自身之外的状态。插件与主程序同进程，接口契约不是不可信代码沙箱；字段封装和 TypeScript 检查也不等于隔离任意恶意插件。

## 两种装配方式与配置

A 在 [CodePlugins.ts](../src/host/CodePlugins.ts) 静态导入实例，通过 Assembly.add 读取对应 package.json，再调用 PluginHost.activate。Assembly 仅在方式 A 时动态导入 CodePlugins；配置装配不会求值其中的可选包。B 由同一 Assembly 配上 PluginLoader，解析并动态 import 默认实例，最后调用完全相同的 activate。没有绕过清单或事务的直接 activate 快捷通路。

```json
{
  "plugins": [
    { "module": "./plugins/stats" },
    { "module": "./plugins/dir" },
    { "module": "./plugins/shape-box" },
    { "module": "./plugins/tree-star" }
  ]
}
```

相对路径以配置文件目录为基准；包名使用 Node `createRequire(...).resolve` 的模块定位规则，目录读取其 package.json 的 main。以 `.ts` 为 main 的源码包由 tsx 运行；构建脚本复制清单并改为 `.js`，编译版本使用 `dist/plugins.config.json`。没有对具体可选包名的映射或条件分支。包须默认导出同步的 Plugin 实例；`options` 原样传入 `activate(context, options)`，本次四个可选插件没有需要配置的参数，测试用插件验证了 options 传递。`enabled:false` 不解析、不求值、不激活该模块。配置整体先检查结构，因此末项无效也不会先激活前面的项。

package.json 的 contributes 可包含 shapes、commands、decorators、attributes 四类字符串名称数组；缺省为空，数组不允许重复，处理器使用稳定注册名。加载顺序就是配置顺序；help、图形语法与标签顺序相应稳定。同步激活结束后封闭上下文，防止迟到注册。

失败均输出 error 并继续启动：

- 顶层模块定位不到：`error: plugin not found: <module>`。
- 模块没有默认导出：`error: plugin has no default export: <module>`。
- 名称集合不等：`error: plugin manifest mismatch: <name> (declared: …, registered: …)`。
- 求值、依赖或激活抛错：`error: plugin failed to activate: <name> (<reason>)`；依赖缺失不会误报顶层模块不存在。
- 同类重名：`error: duplicate registration: <category>/<name>`。
- 配置语法或结构错误：`error: invalid plugin config`，仅内置能力启动。

## ADR

### ADR-1：属性扩展契约与事务

选择 `handles(shape, attr)`、`apply(shape, attr, value, document)`，传入领域对象及当前**编辑副本**，不要求处理器闭包捕获全局文档。处理器用公开方法判断类型、访问子部件；BoxAttributes 通过 Box 的 setFill/setLabel 修改私有结构。

按注册顺序查询全部处理器；多个同时命中直接拒绝，不设隐式优先级，不组合覆盖。无人命中时仅走图形自身原白名单。处理器失败绝不转入默认实现。整个 set 仍在一个 EditCommand 中执行：clone → apply → validate → 保存前后快照 → Editor 发布并更新历史。任何阶段抛错都不发布，不改 undo/redo、I/O 屏障和保存点。一条处理器修改多个部件也只产生一个历史单元。测试同时保留既有 undo 与 redo，再模拟部分写入后抛错。

### ADR-2：box 结构、派生 id 与读回

Box 是 Group 子类，SVG tag 为 g，领域 label 为 box#id；树摘要显示 g#id，类型标注由独立 TreeDecorator 追加。默认填充 #4a90d9，文字位置为 x+20、y+35，沿用 Phase 1 给定模板。scale 同乘几何，move 递归执行。必要子部件 id 为 `<id>-rect`、`<id>-label`，全新增子树在挂入前检查冲突。支持更多子节点和 box 嵌套。

保存为 `<g data-kind="box">`；读回先构造普通 SVG 子树，再调用注册的 restore。没有 BoxProvider 时保留普通 g、子部件与 data-kind，以免丢图形。插件存在而必要直接子部件缺失或类型不对，选择**拒绝整个读入**，不生成不完整对象。Codec 提供 invalid box 细节，文件命令保持 Phase 1 的 `cannot read file: <path>` 输出，原文档和历史保持。重复 id 在转换前全局检查，装不装插件都拒绝。

直接删除、addto 移走、group 收走必要子部件由 Box.remove 拒绝；解组由 assertUngroupable 拒绝，即使 box 位于根级也优先报 composite 错误。整棵 Box 删除、收编与移动允许。必要部件的几何或样式可以直接编辑；本阶段不强制自动重新布局。

### ADR-3：dirty、祖先与标签顺序

选择“当前内容与最近成功 init/read/save 的基线不同”。init/read 设为干净；新创建节点立即标 *；canvas 尺寸改变会使根变脏，但按 Phase 1 仍清空编辑历史。保存失败不改基线，成功保存重置基线；之后编辑、undo 回到保存点时星号消失，redo 再出现。

比较每个节点的属性、文本和有序子树。因此后代变化向所有祖先传播，删除或重排会标父行，删除后的节点本身不再显示；根比较整个文档，包括画布属性。基线缓存与指纹 Map 均在 ModifiedStar 实例字段中，实例互不共享。内核只传 document 与 savedDocument，不维护标签集合。顺序是注册顺序，默认 BoxTypeLabel 先、ModifiedStar 后，所以同一行是 `(box) *`；二者不导入彼此。

### ADR-4：加载的校验时机与回滚

每个插件拿到单独的暂存注册表。激活结束先检查与已成功插件的重复名，再比较四类清单集合，全部通过后一次性合并。重复名、清单不匹配、激活抛错均丢弃本次全部类别，已成功插件保留，后续插件继续。禁止异步激活，以避免清单校验时仍在追加注册；上下文结束后封闭。相较复杂卸载机制，本阶段无需热加载，不添加撤销已发布插件的功能。

### ADR-5：目录访问与适配器角色

DirectoryAccess 是目标接口，提供 currentDirectory/list；DirCommand 是 Client；NodeDirectoryAdapter 是 Adapter；Node 的 process.cwd 与 readdirSync/Dirent 是 Adaptee。适配器只把 Node 信息转为 DirectoryEntry，命令负责参数、标记、排序和用户错误。替身不访问磁盘，真实适配器测试用临时目录，A/B 都构造同一 DirPlugin 和适配器。

DIR 在前、FILE 随后，再列 LINK 和 OTHER；各组用 JavaScript 字符串的 UTF-16 字典序，避免 locale 造成排序漂移。隐藏项保留，`.` 和 `..` 排除，符号链接用 `[LINK]` 显示且不跟随，特殊项用 `[OTHER]`。只列当前进程目录的直接子项；read/save 不改变 cwd。目录读取失败由命令转换成 `cannot read directory: <path>`；错误后会话继续，成功或失败均不接触文档、保存点或历史。

## VSCode 实践

完整的启动、接口职责、模式对应与 Phase 1 复用评估见 [扩展说明](../vscode-extension/README.md)。源码与示例都在 vscode-extension 中，使用原生 FileDecorationProvider 与 DocumentSymbolProvider，不重命名文件，不改 SVG 内容，不自建大纲视图。

[真实宿主测试结果](evidence/vscode-host.json) 记录 VSCode 版本及已执行的断言：文件标记、非 SVG 文件与同后缀目录、符号嵌套与无 id 文本、第 3 行定位、未保存编辑更新、不完整 XML 返回空符号、恢复后磁盘字节一致。提供的课程示意图保留在 pj1-phase2 中，与本项目截图分开。

本项目实际截图见 [文件标记](evidence/vscode-badge.jpg)、[原生大纲定位](evidence/vscode-outline.jpg)。

## 过程记录与对建议的检查

1. 先复核现有实现和 final，运行原有 15 项测试。观察 VSCode 原生 TypeScript 大纲与自定义 Markdown 编辑器的差异，选择 DocumentSymbol 接口；先完成独立扩展，再进行 CLI 重构。
2. 检查复用建议：直接复用 SvgCodec 会补 id 且丢失源码位置，也会拒绝 CLI 未支持的 SVG 元素，不适合大纲。保留 XML 依赖与递归思路，单独提取源码符号；真实宿主发现空符号命令会返回 undefined，修正测试以接受宿主的空集合表示。
3. 重构建议最初可能把可选插件名称放进加载器；通过组合根与无具体导入的 PluginLoader 分离，避免将固定表换个位置。属性沿用既有副本事务，未增加第二套撤销系统。
4. 指标脚本最初按 TypeScript 传统入口读取 AST，实际 TypeScript 7 的入口已变化。指标专用别名固定官方 TypeScript 6.0.3；发现两包同时提供 tsc 命令，构建脚本显式指定现有 TypeScript 7 编译器路径，避免隐式切换工具链。
5. 先提交可扩展框架并通过 Phase 1 回归，首次从 Git 历史生成指标；随后分别接入命令、box、星号。Box 的 A/B 演示各有真实验证提交，不用后补虚构的开发节点。实际大纲点击发现用户的图片预览关联会重新打开 SVG，给示例工作区加入文本编辑器关联后，核对了 text 第 5 行与 rect 第 3 行的真实点击跳转并截图。收尾检查发现共用入口会提前求值代码装配的可选包，增加 CodePlugins 组合根并只在 A 启动时导入，验证 B 和 builtin-only 都未加载可选模块。全部可选能力关闭后再次对照 final，不用启用标签后的近似输出替代兼容性证据。

## 提交差异证据

| 节点 | Commit / 分支 | 运行代码范围 |
|---|---|---|
| VSCode | `38a934d` | 扩展、示例、宿主与解析器测试 |
| 框架 | `25ba6ed` | 四接口、注册事务、公开 API、内置装配、基线回归、指标脚本 |
| stats 与 dir | `cde91b9` | 新增两个包，只改组合根 Assembly；含首次指标 |
| Box A | `811d983` | 新增 shape-box，只改一个运行装配文件 Assembly；新增独立测试 |
| Box B | `e37eceb` / `feat/phase2-box-config-demo` | 从命令节点独立演示：同一 shape-box 文件，只改配置，无既有运行源码修改 |
| 标签 | `4037451` | 新增 tree-star，只改 Assembly 和配置；Box 标签已在 box 包注册 |
| 装配修正 | `eaf6f65` | 方式 A 延迟导入 CodePlugins；配置和 builtin-only 入口不求值可选包 |

A/B 演示提交当时的组合根位于 Assembly；收尾的延迟装配修正把可选实例移到 CodePlugins，未改变插件接口或上述不可变提交。

可直接核查：

```bash
git diff --name-status 811d983^ 811d983
git diff 811d983^ 811d983 -- src/cli src/commands src/model src/svg src/extensions src/api.ts plugins ':(exclude)plugins/shape-box'
git diff --name-status e37eceb^ e37eceb
git diff e37eceb^ e37eceb -- src plugins ':(exclude)plugins/shape-box'
git diff 811d983 e37eceb -- plugins/shape-box  # 同一插件逐字节相同
git diff 4037451^ 4037451 -- src/cli src/commands src/model src/svg src/extensions src/api.ts plugins ':(exclude)plugins/tree-star'
rg -n 'import|require|switch' src/host/PluginLoader.ts
```

核查路径实际存在，排除了新增插件目录；人工检查加载器只有通用解析与加载，没有具体包名分支。package.json 的新增依赖仅为 VSCode 类型声明和指标 AST 工具，均来自官方 npm 包；锁文件保留。没有将运行逻辑藏在元数据里。

## 质量保证与交付范围

[transcript](transcript/) 中只在 `.txt` 输入文件保存命令和注释；预期输出使用 `.expected.txt`，所需 SVG 单独存放。基础会话对照 Git final 的真实源码进程；三个会话分别执行代码装配、配置装配及编译后的配置入口，stdout 逐字节相同。目录会话在固定临时目录执行，日志在内存中，read/save 使用子目录，目录顶层列表保持不变。

自动测试覆盖每个插件独立注册与调用、无插件缺省行为、处理器多命中与失败原子性、box 派生 id 冲突与结构保护/读回降级、dirty 的保存/撤销/祖先传播、目录替身和真实适配器、加载失败/清单不符/重复注册/跨类别回滚/后续继续。真实 VSCode 宿主测试单独记录，不把纯解析器测试当作界面验收。

[Git 历史指标](../docs/metrics/README.md) 的文件清单、职责、行数与圈复杂度由脚本生成，CLI 三类与 VSCode 单列。`npm run metrics -- final p2` 可复算；文档提交不影响运行源码指纹。

验收环境为 macOS、Node.js 22.23.4、VSCode 1.148。类型检查、CLI/扩展构建与全部 36 项自动化测试通过，另有真实 VSCode 宿主断言和界面点击截图。未扩展选做图形、图形预览或完整 SVG 规范支持；未执行其他操作系统和大文档性能验收。main 与已有 final 不用于本次开发，p2 在所有必做项收尾后标记，开发历史按项目规范同步至同一远程。
