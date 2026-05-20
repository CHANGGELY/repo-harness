---
name: repo-harness
description: Audit and bootstrap repository harnesses for large codebases. Use when a repository needs AGENTS layering, noise exclusion, a codebase map, or language-scoped MCP setup before coding begins, or when Codex should call the `audit_repo` / `bootstrap_repo` MCP tools.
---

# Repo Harness

## Use

- Run this before large-codebase work.
- Prefer it when the repo lacks clear root instructions, ignores too much noise, or needs a short map of subprojects.
- Prefer the MCP tools `audit_repo` / `bootstrap_repo`.
- Use the slash commands in `commands/` only as human-facing shortcuts.

## What to check

- Root `AGENTS.md` exists and is short.
- Subprojects with their own `AGENTS.md` are not overridden.
- Root `README.md` has a small codebase map.
- Root `.rgignore` / `.ignore` excludes generated output, vendored code, logs, and build artifacts.
- Language-specific MCP/LSP is only enabled for languages actually present in the repo.
- Bootstrap writes only missing root harness files; it does not overwrite existing project-specific guidance.

## Output

- List the missing pieces.
- Suggest only the minimum next action.
- Do not rewrite project-specific rules unless explicitly asked.
