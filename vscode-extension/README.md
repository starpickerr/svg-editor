# SVG Outline and Badge

在仓库根执行 `npm ci`、`npm run build:extension`，然后运行：

```bash
code --new-window --disable-extensions --extensionDevelopmentPath "$PWD/vscode-extension" "$PWD/vscode-extension/examples"
```

也可在仓库的 VSCode 编辑器中按 F5，选择 `SVG Outline and Badge`，构建任务会先自动编译。

这是扩展开发宿主；不会将扩展安装到日常 Profile。打开 `example.svg` 的文本编辑器，展开 Explorer 下的原生「大纲」，点击 `rect#start` 应定位第 3 行。`example.svg` 右侧显示 `[]`，`plain.txt` 和目录 `folder.svg` 不显示。

源码改名或添加元素后，大纲按未保存文本更新；XML 未闭合时暂时为空，修复后恢复。示例工作区的 `.vscode/settings.json` 将 SVG 关联到文本编辑器，避免用户已有图片预览关联使原生大纲点击重新打开图片。该设置只属于示例工作区。若其他 SVG 符号扩展抢占显示，使用上述 `--disable-extensions` 启动命令。

真实宿主测试：

```bash
SVGFRAME_EVIDENCE="$PWD/doc/evidence/vscode-host.json" code --new-window \
  --user-data-dir /tmp/svgframe-test-profile --extensions-dir /tmp/svgframe-test-extensions \
  --disable-workspace-trust --skip-welcome --skip-release-notes \
  --extensionDevelopmentPath "$PWD/vscode-extension" \
  --extensionTestsPath "$PWD/vscode-extension/out/test/ExtensionTests.js" \
  "$PWD/vscode-extension/examples" --wait
```

测试宿主运行结束后关闭窗口，结果写入指定 JSON；断言失败时 VSCode 的 `logs/*/window*/renderer.log` 会记录异常。独立运行扩展也可在此目录 `npm install && npm run build`。

VSCode 负责 Explorer、Outline、文件系统服务、文本版本和定位；扩展在 `activate` 中注册 `FileDecorationProvider` 与 `DocumentSymbolProvider`。宿主需要标记时调用前者，需要当前文本符号时调用后者；返回 `DocumentSymbol` 的嵌套 children、range 与 selectionRange。注册和 watcher 均进入 subscriptions，卸载时销毁。

文件装饰是“视觉附加信息”的装饰，但不是经典 GoF Decorator：没有包装文件对象并实现同一文件接口；文件名、内容都不变。`SvgFileDecorationProvider` 将 Uri 与 FileStat 适配为 FileDecoration，`SvgSymbolProvider` 将解析器的源位置树适配为 VSCode DocumentSymbol，更贴近 Adapter。真正的对象组合发生在 VSCode 接口消费和符号 children 中。

复用评估：沿用 Phase 1 的 XML 依赖和递归遍历思路。没有直接复用 `SvgCodec`/`Shape`：它们面向可编辑领域对象，会补 id、拒绝未知图形、保留几何状态但丢弃源码位置；大纲则须允许无 id 和任意 SVG 元素，精确保留源码偏移。轻量 `SvgOutlineParser` 验证 XML 后扫描标签偏移，跳过注释、CDATA、处理指令，支持引号中的 `>`。它不承担完整 SVG 规范校验。

实现前已观察当前 VSCode 的 TypeScript 原生大纲：类为父节点、属性为子节点，可折叠；自定义 Markdown webview 则显示“活动编辑器无法提供大纲信息”。本扩展选择原生 DocumentSymbol 接口，不另建树视图。
