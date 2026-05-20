---
description: Audit a repository's harness and generate a repo-local mcpls.toml for detected languages.
---

# Repo Harness Bootstrap

## Preflight

1. Confirm the current directory is the target repository root or a nested project root.
2. Check for local `AGENTS.md`, `README.md`, `.rgignore`, and `.ignore` files.
3. Detect repository languages from file markers.

## Plan

1. Audit harness files and ignore rules.
2. Detect active languages.
3. Create missing root harness files when absent.
4. Generate or refresh `mcpls.toml` with only the matching LSP servers.

## Commands

Prefer the plugin MCP tool `bootstrap_repo`. The AI-facing entry is the `repo-harness` skill; this file is a human-facing shortcut.

CLI fallback after installation:

```bash
cd /path/to/repo
node ~/plugins/repo-harness/scripts/repo-harness-mcp.mjs bootstrap_repo
```

The script writes missing root `AGENTS.md`, `README.md`, `.rgignore`, `.ignore`, then refreshes `mcpls.toml` in the current repository root and prints a compact JSON summary.

## Verification

1. Re-run the bootstrap script and confirm the reported languages are stable.
2. Confirm `mcpls.toml` exists in the repo root.
3. Confirm only detected language servers are included.
4. Confirm pre-existing root files were not overwritten.

## Summary

## Result
- **Action**: Audit harness and generate `mcpls.toml`
- **Status**: ready
- **Details**: bootstrap missing root harness files and language-scoped LSP config only

## Next Steps

- Run the command from a repo root.
- Install any missing language server binaries if a detected language cannot start.
