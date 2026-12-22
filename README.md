# OpenTV Studio for DeepSeek Harness

在 DeepSeek Harness（DSH）侧栏或对话右侧打开本地 [OpenTV](https://github.com/nexu-io/opentv) 工作台。支持主题同步、项目和画布导航、将画布提示词复制到聊天框。非官方插件，面向 Windows x64。

## 安装

1. 按 [OpenTV 安装说明](https://github.com/nexu-io/opentv/blob/main/install.md) 准备源码和依赖，确保已构建 `web/dist/index.html`。如需在对话中编辑画布，另行配置 OpenTV MCP。
2. 在 **OpenTV 源码根目录**运行下列 PowerShell 命令。插件按父目录查找 OpenTV，不要将插件单独放在其他位置。

```powershell
git clone https://github.com/mflu/dsh-opentv-plugin.git
npm install --prefix "$HOME/.opentv/runtime" node-win-x64@22 --ignore-scripts --no-audit --no-fund
node --test ./dsh-opentv-plugin/test.mjs
```

3. **DSH 桌面版**：若上游尚未允许 `dsh-app://app` 嵌入，请先保存改动、停止 Studio，再从 OpenTV 根目录检查补丁。基准为 [OpenTV 2e1c25f](https://github.com/nexu-io/opentv/commit/2e1c25fb5cee675251522f5b45ebcff61e88012f)。已包含修复时跳过；检查失败不要强制应用。

```powershell
git apply --check ./dsh-opentv-plugin/patches/opentv-desktop.patch
if ($LASTEXITCODE -eq 0) { git apply ./dsh-opentv-plugin/patches/opentv-desktop.patch }
```

4. 在 DSH 插件管理器中将刚克隆的目录作为本地 bundle 链接安装，启用 `opentv-dsh`。也可将该目录的绝对路径交给 DSH 助手，请它链接安装。开发环境：DSH Desktop 0.3.0-rc.2，Node.js 22.19+。

## 使用与排查

- 侧栏选择 OpenTV，或从对话右侧新标签打开。对话工具 `opentv_dsh_open_panel` 可指定 `projectId` 和 `canvasId`，请求保留 20 秒，需保持当前对话可见。排队成功不代表画面已显示。
- 仅支持本机端口 `41730` 和默认 `~/OpenTVProjects`。若握手超时，检查端口是否被旧服务占用、补丁是否生效，然后重启 Studio 并点击 Retry。不要放宽所有页面的嵌入策略。
- 模型、密钥和计费由 Studio 管理。插件不附带密钥或生成额度。停用插件前请保存项目并等待任务完成。

## 补丁来源

`patches/opentv-desktop.patch` 修改 OpenTV 的嵌入来源策略和回归测试，只对 DSH 托管的嵌入页增加桌面来源。上游代码的 Apache-2.0 许可与署名见 [LICENSE](patches/LICENSE) 和 [NOTICE](patches/NOTICE)。
