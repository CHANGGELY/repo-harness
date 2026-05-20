---
description: Audit a repository's harness files, ignore rules, and nested project boundaries.
---

# Repo Harness Audit

## Preflight

1. Confirm the current directory is the intended repository root.
2. Check for nested `AGENTS.md` files before assuming repo-wide rules.

## Plan

1. Audit root instructions and noise filters.
2. Summarize missing harness pieces.

## Commands

Prefer the plugin MCP tool `audit_repo`. The AI-facing entry is the `repo-harness` skill; this file is a human-facing shortcut.

CLI fallback after installation:

```bash
cd /path/to/repo
node ~/plugins/repo-harness/scripts/repo-harness-mcp.mjs audit_repo
```

## Verification

1. Confirm the script reports the expected root files.
2. Confirm the ignore rules still exclude generated and vendored paths.

## Summary

## Result
- **Action**: Audit repository harness
- **Status**: ready
- **Details**: read-only check

## Next Steps

- If root guidance is missing, add a short `AGENTS.md`.
- If ignore rules are incomplete, extend `.rgignore` or `.ignore`.
