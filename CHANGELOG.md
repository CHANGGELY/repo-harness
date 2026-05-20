# Changelog

## v0.2.1

- 把插件内容安装到 `~/plugins/repo-harness`
- 保留 `~/.agents/plugins/marketplace.json` 作为索引
- 新增 `skills/repo-harness/agents/openai.yaml`，让 Codex 能自动发现 `repo-harness`
- 明确把 AI 入口指向 `audit_repo` / `bootstrap_repo`

## v0.2.0

- 首次公开发布
- 支持仓库 harness 审计
- 支持按语言生成 `mcpls.toml`
- 支持本地插件安装与卸载
- 支持 GitHub 源码分发
