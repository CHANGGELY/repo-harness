# repo-harness

`repo-harness` 是一个给 Codex 用的本地插件，目标是把“大型代码库进入前的外层框架”标准化。

它做三件事：

1. 审计仓库根目录有没有最基本的 harness 文件：`AGENTS.md`、`README.md` codebase map、`.rgignore`、`.ignore`
2. 在缺失时补最薄的一层根目录模板，不覆盖已有项目规则
3. 按仓库真实语言生成 repo-local `mcpls.toml`，只声明需要的语言服务器（LSP，语言服务器协议）入口

## 适用场景

- 多子项目工作区，根目录噪音很多
- 大仓库里 agent 容易盲搜、误跑全量测试
- 想把“根目录入口规则 + 局部规则分层 + LSP 按语言启用”做成可复用插件

## 插件目录结构

```text
repo-harness/
├── .codex-plugin/plugin.json
├── .mcp.json
├── assets/
├── commands/
├── skills/
├── scripts/
├── install.sh
└── uninstall.sh
```

## 安装

默认安装方式是软链接，适合源码开源后继续本地修改。插件内容会放到 `~/plugins/repo-harness`，而索引仍写入 `~/.agents/plugins/marketplace.json`。
如果当前系统不允许创建软链接，安装脚本会自动退回为复制安装。

```bash
git clone https://github.com/CHANGGELY/repo-harness.git
cd repo-harness
./install.sh
```

安装脚本会做两件事：

1. 把当前源码目录链接到 `~/plugins/repo-harness`
2. 创建或更新 `~/.agents/plugins/marketplace.json`

如果你不想用软链接，而是想装一份拷贝：

```bash
./install.sh --mode copy --force
```

如果已经装过旧版本并且安装目标指向别处：

```bash
./install.sh --force
```

安装完成后，建议重开一个 Codex 会话，让技能列表和 MCP 工具重新加载。

## 使用

推荐方式是在目标仓库根目录里直接让 Codex 调这个插件的 MCP 工具。对 AI 来说，真正的入口是 `$repo-harness` 技能和下面两个工具：

- `audit_repo`
- `bootstrap_repo`

CLI 兜底方式：

```bash
cd /path/to/your/repo
node ~/plugins/repo-harness/scripts/repo-harness-mcp.mjs audit_repo
node ~/plugins/repo-harness/scripts/repo-harness-mcp.mjs bootstrap_repo
```

`bootstrap_repo` 的行为是：

- 如果根目录缺 `AGENTS.md`，补一份很短的入口规则
- 如果根目录缺 `README.md`，补一份很短的 codebase map
- 如果根目录缺 `.rgignore` / `.ignore`，补默认噪音排除规则
- 每次都刷新 `mcpls.toml`

它不会覆盖已经存在的根目录文件。

## LSP 前提

这个插件只负责生成 `mcpls.toml`，不负责替你安装语言服务器二进制。

如果你的仓库里用了这些语言，请自行保证对应命令在 `PATH` 上可用：

- Python: `pyright-langserver`
- TypeScript / JavaScript: `typescript-language-server`
- Rust: `rust-analyzer`

如果某种语言没有用到，`mcpls.toml` 里就不会写它。

## 卸载

```bash
./uninstall.sh
```

这会移除：

- `~/.agents/plugins/plugins/repo-harness`
- `~/.agents/plugins/marketplace.json` 里的 `repo-harness` 条目

不会删除你本地 clone 下来的源码目录。

## 发布到 GitHub

如果你是 fork 之后再发布，记得把下面两个地方替换成你自己的仓库地址：

- `.codex-plugin/plugin.json` 里的 GitHub URL
- 本 README 里的 clone URL

然后正常推到 GitHub 仓库即可。当前这套分发方式是“源码开源 + 用户本地安装”，不是官方 Codex 插件市场分发。
