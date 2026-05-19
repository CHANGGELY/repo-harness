#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const repoRoot = process.cwd();
const ignoredDirs = new Set([
  ".git",
  ".hg",
  ".next",
  ".pnpm-store",
  ".ruff_cache",
  ".svn",
  ".turbo",
  ".venv",
  ".vercel",
  "__pycache__",
  "build",
  "coverage",
  "dist",
  "generated",
  "logs",
  "node_modules",
  "out",
  "reports",
  "target",
  "third_party",
  "tmp",
  "vendor",
  "venv",
]);

const defaultIgnorePatterns = [
  ".venv/",
  "venv/",
  "**/node_modules/",
  "**/.next/",
  "**/.turbo/",
  "**/.vercel/",
  "**/__pycache__/",
  "**/.ruff_cache/",
  "**/coverage/",
  "**/dist/",
  "**/build/",
  "**/target/",
  "**/generated/",
  "**/vendor/",
  "**/third_party/",
  "**/logs/",
  "**/reports/",
  "**/.git/",
];

const languageDefinitions = [
  {
    name: "rust",
    markers: ["Cargo.toml", "rust-toolchain.toml"],
    extensions: [".rs"],
    server: {
      language_id: "rust",
      command: "rust-analyzer",
      args: [],
      file_patterns: ["**/*.rs"],
      heuristics: ["Cargo.toml", "rust-toolchain.toml"],
    },
  },
  {
    name: "python",
    markers: ["pyproject.toml", "setup.py", "requirements.txt", "pyrightconfig.json"],
    extensions: [".py", ".pyi", ".pyw"],
    server: {
      language_id: "python",
      command: "pyright-langserver",
      args: ["--stdio"],
      file_patterns: ["**/*.py", "**/*.pyi", "**/*.pyw"],
      heuristics: ["pyproject.toml", "setup.py", "requirements.txt", "pyrightconfig.json"],
    },
  },
  {
    name: "typescript",
    markers: ["package.json", "tsconfig.json", "jsconfig.json"],
    extensions: [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"],
    server: {
      language_id: "typescript",
      command: "typescript-language-server",
      args: ["--stdio"],
      file_patterns: ["**/*.ts", "**/*.tsx", "**/*.js", "**/*.jsx", "**/*.mjs", "**/*.cjs"],
      heuristics: ["package.json", "tsconfig.json", "jsconfig.json"],
    },
  },
];

function toPosix(value) {
  return value.split(path.sep).join("/");
}

async function exists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function safeReadDir(dirPath) {
  try {
    return await fs.readdir(dirPath, { withFileTypes: true });
  } catch {
    return [];
  }
}

async function listFilesRecursive(dir, acc = []) {
  const entries = await safeReadDir(dir);
  for (const entry of entries) {
    if (ignoredDirs.has(entry.name)) {
      continue;
    }

    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await listFilesRecursive(fullPath, acc);
      continue;
    }

    acc.push(fullPath);
  }
  return acc;
}

function renderTomlArray(values) {
  return `[${values.map((value) => JSON.stringify(value)).join(", ")}]`;
}

function getNormalizedFiles(files) {
  return files.map((file) => toPosix(path.relative(repoRoot, file)).toLowerCase());
}

function hasMatchingExtension(files, extensions) {
  return files.some((file) => extensions.includes(path.extname(file).toLowerCase()));
}

function detectLanguages(files) {
  const normalized = getNormalizedFiles(files);
  const detected = [];

  for (const definition of languageDefinitions) {
    const hasMarker = definition.markers.some((marker) =>
      normalized.some((file) => file.endsWith(marker.toLowerCase())),
    );
    const hasExtension = hasMatchingExtension(files, definition.extensions);
    if (hasMarker || hasExtension) {
      detected.push(definition);
    }
  }

  return detected;
}

function renderMcplsToml(languages) {
  const lines = [];
  lines.push("[workspace]");
  lines.push(`roots = ${renderTomlArray(["."])}`);
  lines.push(`position_encodings = ${renderTomlArray(["utf-8", "utf-16"])}`);
  lines.push("heuristics_max_depth = 10");
  lines.push("");

  for (const language of languages) {
    lines.push("[[lsp_servers]]");
    lines.push(`language_id = ${JSON.stringify(language.server.language_id)}`);
    lines.push(`command = ${JSON.stringify(language.server.command)}`);
    lines.push(`args = ${renderTomlArray(language.server.args)}`);
    lines.push(`file_patterns = ${renderTomlArray(language.server.file_patterns)}`);
    lines.push("timeout_seconds = 30");
    lines.push("[lsp_servers.heuristics]");
    lines.push(`project_markers = ${renderTomlArray(language.server.heuristics)}`);
    lines.push("");
  }

  return lines.join("\n").trimEnd() + "\n";
}

function humanizeLanguageList(languages) {
  if (languages.length === 0) {
    return "未识别出明确语言";
  }
  return languages.join(" / ");
}

function summarizeDirectory(entryName, childEntries) {
  const childNames = new Set(childEntries.map((entry) => entry.name));
  const notes = [];

  if (childNames.has("AGENTS.md")) {
    notes.push("有自己的 AGENTS.md");
  }

  const detected = [];
  for (const definition of languageDefinitions) {
    const hasMarker = definition.markers.some((marker) => childNames.has(marker));
    const hasExtension = childEntries.some(
      (entry) => entry.isFile() && definition.extensions.includes(path.extname(entry.name).toLowerCase()),
    );
    if (hasMarker || hasExtension) {
      detected.push(definition.name);
    }
  }

  if (detected.length > 0) {
    notes.push(`可能是 ${humanizeLanguageList(detected)} 子项目`);
  } else if (childEntries.some((entry) => entry.isDirectory())) {
    notes.push("更像辅助目录或工作区分组");
  } else {
    notes.push("目录规模较小，进入前再确认用途");
  }

  return {
    name: entryName,
    notes,
  };
}

async function buildDirectoryMap(topLevelEntries) {
  const directories = topLevelEntries
    .filter((entry) => entry.isDirectory())
    .filter((entry) => !ignoredDirs.has(entry.name))
    .filter((entry) => !entry.name.startsWith("."))
    .slice(0, 12);

  const results = [];
  for (const entry of directories) {
    const childEntries = await safeReadDir(path.join(repoRoot, entry.name));
    results.push(summarizeDirectory(entry.name, childEntries));
  }

  return results;
}

async function collectRepoFacts() {
  const files = await listFilesRecursive(repoRoot);
  const topLevelEntries = await safeReadDir(repoRoot);
  const topLevelNames = new Set(topLevelEntries.map((entry) => entry.name));
  const detectedLanguages = detectLanguages(files);
  const nestedAgents = files
    .map((file) => toPosix(path.relative(repoRoot, file)))
    .filter((file) => path.posix.basename(file) === "AGENTS.md" && file !== "AGENTS.md")
    .sort();
  const directoryMap = await buildDirectoryMap(topLevelEntries);

  return {
    files,
    topLevelNames,
    detectedLanguages,
    nestedAgents,
    directoryMap,
  };
}

function renderGeneratedAgents(facts) {
  const lines = [];
  lines.push("# Root AGENTS.md");
  lines.push("");
  lines.push("这个文件只负责仓库根目录的入口约定。子目录如果已有自己的 `AGENTS.md`，优先使用子目录规则。");
  lines.push("");
  lines.push("## 工作方式");
  lines.push("");
  lines.push("- 开始改代码前，先确认当前任务落在哪个子目录或子项目。");
  lines.push("- 如果目标目录已经有自己的 `AGENTS.md`，进入那个目录再继续。");
  lines.push("- 不要在仓库根目录直接跑全量测试、全量 lint 或跨项目构建，除非任务明确要求。");
  lines.push("- 搜索时先尊重根目录 `.rgignore` / `.ignore`，避免把生成物、第三方依赖和构建产物扫进上下文。");
  lines.push("");
  lines.push("## 子目录规则");
  lines.push("");

  if (facts.nestedAgents.length > 0) {
    for (const relativePath of facts.nestedAgents) {
      lines.push(`- \`${relativePath}\` 已存在局部规则；进入对应目录后优先读取。`);
    }
  } else {
    lines.push("- 当前仓库还没有检测到子目录级 `AGENTS.md`；后续如果某个子项目规则变多，应在该子目录单独补一份。");
  }

  lines.push("");
  lines.push("## 代码边界");
  lines.push("");

  if (facts.directoryMap.length > 0) {
    for (const item of facts.directoryMap) {
      lines.push(`- \`${item.name}/\`：${item.notes.join("；")}。`);
    }
  } else {
    lines.push("- 根目录结构较扁平；如后续目录继续增长，建议补一份简短 codebase map。");
  }

  lines.push("");
  lines.push("## 产物原则");
  lines.push("");
  lines.push("- 根目录说明尽量短，只放入口规则、目录边界和常见坑。");
  lines.push("- 目录专属约定写进该目录自己的 `AGENTS.md`，不要把局部规则堆到根目录。");
  return lines.join("\n") + "\n";
}

function renderGeneratedReadme(facts) {
  const lines = [];
  lines.push("# Codebase Map");
  lines.push("");
  lines.push("这是仓库根目录的简短导航。开始任务前，先选对子目录，再进入对应目录继续。");
  lines.push("");
  lines.push("## 顶层目录");
  lines.push("");

  if (facts.directoryMap.length > 0) {
    for (const item of facts.directoryMap) {
      lines.push(`- \`${item.name}/\``);
      lines.push(`  - ${item.notes.join("；")}。`);
    }
  } else {
    lines.push("- 当前仓库没有明显的顶层子目录结构。");
  }

  lines.push("");
  lines.push("## 检测到的语言");
  lines.push("");
  lines.push(`- ${humanizeLanguageList(facts.detectedLanguages.map((language) => language.name))}`);
  lines.push("");
  lines.push("## 使用建议");
  lines.push("");
  lines.push("- 修改前先进入目标子目录，再读取局部规则。");
  lines.push("- 搜索和测试优先按子项目拆开执行，不要默认从根目录横扫。");
  return lines.join("\n") + "\n";
}

function renderGeneratedIgnore() {
  return `${defaultIgnorePatterns.join("\n")}\n`;
}

function buildAuditResult(facts) {
  const issues = [];

  if (!facts.topLevelNames.has("AGENTS.md")) {
    issues.push("missing root AGENTS.md");
  }
  if (!facts.topLevelNames.has("README.md")) {
    issues.push("missing root README.md codebase map");
  }
  if (!facts.topLevelNames.has(".rgignore")) {
    issues.push("missing root .rgignore");
  }
  if (!facts.topLevelNames.has(".ignore")) {
    issues.push("missing root .ignore");
  }

  return {
    repoRoot,
    issues,
    detectedLanguages: facts.detectedLanguages.map((language) => language.name),
    suggestedLsp: facts.detectedLanguages.map((language) => language.server),
    nestedAgents: facts.nestedAgents,
    directoryMap: facts.directoryMap,
    notes: [
      "This audit is read-only.",
      "bootstrap_repo writes missing harness files and refreshes mcpls.toml.",
    ],
  };
}

async function writeIfMissing(filePath, content, written, skipped) {
  if (await exists(filePath)) {
    skipped.push(path.basename(filePath));
    return;
  }

  await fs.writeFile(filePath, content, "utf8");
  written.push(path.basename(filePath));
}

async function buildBootstrapResult() {
  const facts = await collectRepoFacts();
  const written = [];
  const skipped = [];

  await writeIfMissing(path.join(repoRoot, "AGENTS.md"), renderGeneratedAgents(facts), written, skipped);
  await writeIfMissing(path.join(repoRoot, "README.md"), renderGeneratedReadme(facts), written, skipped);
  await writeIfMissing(path.join(repoRoot, ".rgignore"), renderGeneratedIgnore(), written, skipped);
  await writeIfMissing(path.join(repoRoot, ".ignore"), renderGeneratedIgnore(), written, skipped);

  const mcplsPath = path.join(repoRoot, "mcpls.toml");
  await fs.writeFile(mcplsPath, renderMcplsToml(facts.detectedLanguages), "utf8");

  return {
    repoRoot,
    written,
    refreshed: ["mcpls.toml"],
    skipped,
    detectedLanguages: facts.detectedLanguages.map((language) => language.name),
    suggestedLsp: facts.detectedLanguages.map((language) => ({
      name: language.server.language_id,
      command: language.server.command,
      args: language.server.args,
    })),
    nestedAgents: facts.nestedAgents,
  };
}

async function auditRepo() {
  const facts = await collectRepoFacts();
  process.stdout.write(JSON.stringify(buildAuditResult(facts), null, 2) + "\n");
}

async function bootstrapRepo() {
  const result = await buildBootstrapResult();
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
}

async function handleMcp() {
  let buffer = "";
  let initialized = false;

  function sendMessage(message) {
    const payload = JSON.stringify(message);
    const body = Buffer.from(payload, "utf8");
    process.stdout.write(`Content-Length: ${body.length}\r\n\r\n`);
    process.stdout.write(body);
  }

  function sendResult(id, result) {
    sendMessage({ jsonrpc: "2.0", id, result });
  }

  function sendError(id, code, message) {
    sendMessage({ jsonrpc: "2.0", id, error: { code, message } });
  }

  function listTools() {
    return {
      tools: [
        {
          name: "audit_repo",
          description: "Audit root harness files, layered AGENTS rules, ignore rules, and detected languages.",
          inputSchema: {
            type: "object",
            properties: {},
            additionalProperties: false,
          },
        },
        {
          name: "bootstrap_repo",
          description: "Write missing root harness files and refresh repo-local mcpls.toml for detected languages.",
          inputSchema: {
            type: "object",
            properties: {},
            additionalProperties: false,
          },
        },
      ],
    };
  }

  async function callTool(name) {
    if (name === "audit_repo") {
      const facts = await collectRepoFacts();
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(buildAuditResult(facts), null, 2),
          },
        ],
      };
    }

    if (name === "bootstrap_repo") {
      const result = await buildBootstrapResult();
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(result, null, 2),
          },
        ],
      };
    }

    throw new Error(`Unknown tool: ${name}`);
  }

  process.stdin.setEncoding("utf8");
  process.stdin.on("data", async (chunk) => {
    buffer += chunk;
    while (true) {
      const headerEnd = buffer.indexOf("\r\n\r\n");
      if (headerEnd === -1) {
        return;
      }

      const headerBlock = buffer.slice(0, headerEnd);
      const contentLengthMatch = headerBlock.match(/Content-Length:\s*(\d+)/i);
      if (!contentLengthMatch) {
        buffer = buffer.slice(headerEnd + 4);
        continue;
      }

      const contentLength = Number(contentLengthMatch[1]);
      const bodyStart = headerEnd + 4;
      const bodyEnd = bodyStart + contentLength;
      if (buffer.length < bodyEnd) {
        return;
      }

      const rawMessage = buffer.slice(bodyStart, bodyEnd);
      buffer = buffer.slice(bodyEnd);
      const message = JSON.parse(rawMessage);

      if (message.method === "initialize") {
        initialized = true;
        sendResult(message.id, {
          protocolVersion: message.params?.protocolVersion ?? "2024-11-05",
          serverInfo: { name: "repo-harness", version: "0.2.0" },
          capabilities: { tools: {} },
        });
        continue;
      }

      if (message.method === "notifications/initialized") {
        continue;
      }

      if (!initialized) {
        sendError(message.id ?? null, -32002, "Server not initialized");
        continue;
      }

      if (message.method === "tools/list") {
        sendResult(message.id, listTools());
        continue;
      }

      if (message.method === "tools/call") {
        try {
          const result = await callTool(message.params?.name);
          sendResult(message.id, result);
        } catch (error) {
          sendError(message.id, -32603, error instanceof Error ? error.message : String(error));
        }
        continue;
      }

      if (message.method === "ping") {
        sendResult(message.id, {});
        continue;
      }

      sendError(message.id ?? null, -32601, `Method not found: ${message.method}`);
    }
  });
}

async function main() {
  const command = process.argv[2] || "audit_repo";

  if (command === "audit_repo") {
    await auditRepo();
    return;
  }

  if (command === "bootstrap_repo") {
    await bootstrapRepo();
    return;
  }

  if (command === "mcp") {
    await handleMcp();
    return;
  }

  process.stderr.write(`Unknown command: ${command}\n`);
  process.exit(1);
}

await main();
