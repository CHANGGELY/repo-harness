#!/usr/bin/env node
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const defaultRepoRoot = path.resolve(scriptDir, "..");

function parseArgs(argv) {
  const options = {
    mode: "link",
    force: false,
    marketplaceDir: path.join(os.homedir(), ".agents", "plugins"),
    pluginsDir: path.join(os.homedir(), "plugins"),
    repoRoot: defaultRepoRoot,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--mode") {
      options.mode = argv[index + 1] ?? options.mode;
      index += 1;
      continue;
    }
    if (arg === "--marketplace-dir") {
      options.marketplaceDir = path.resolve(argv[index + 1] ?? options.marketplaceDir);
      index += 1;
      continue;
    }
    if (arg === "--plugins-dir") {
      options.pluginsDir = path.resolve(argv[index + 1] ?? options.pluginsDir);
      index += 1;
      continue;
    }
    if (arg === "--repo-root") {
      options.repoRoot = path.resolve(argv[index + 1] ?? options.repoRoot);
      index += 1;
      continue;
    }
    if (arg === "--force") {
      options.force = true;
      continue;
    }
    throw new Error(`Unknown argument: ${arg}`);
  }

  if (!["link", "copy"].includes(options.mode)) {
    throw new Error(`Unsupported install mode: ${options.mode}`);
  }

  return options;
}

async function loadManifest(repoRoot) {
  const manifestPath = path.join(repoRoot, ".codex-plugin", "plugin.json");
  const raw = await fs.readFile(manifestPath, "utf8");
  return JSON.parse(raw);
}

async function ensureDir(dirPath) {
  await fs.mkdir(dirPath, { recursive: true });
}

async function pathExists(filePath) {
  try {
    await fs.lstat(filePath);
    return true;
  } catch {
    return false;
  }
}

async function sameRealPath(left, right) {
  try {
    const [leftReal, rightReal] = await Promise.all([fs.realpath(left), fs.realpath(right)]);
    return leftReal === rightReal;
  } catch {
    return false;
  }
}

async function installTarget(targetDir, repoRoot, mode, force) {
  const exists = await pathExists(targetDir);
  if (exists) {
    const alreadySame = await sameRealPath(targetDir, repoRoot);
    if (alreadySame) {
      return "reused";
    }
    if (!force) {
      throw new Error(`Target already exists at ${targetDir}. Re-run with --force to replace it.`);
    }
    await fs.rm(targetDir, { recursive: true, force: true });
  }

  if (mode === "link") {
    try {
      await fs.symlink(repoRoot, targetDir, "dir");
      return "linked";
    } catch (error) {
      if (!["EPERM", "EEXIST", "EXDEV"].includes(error?.code)) {
        throw error;
      }
      await fs.cp(repoRoot, targetDir, {
        recursive: true,
        force: true,
        filter(source) {
          const base = path.basename(source);
          return base !== ".git" && base !== ".DS_Store";
        },
      });
      return "copied-fallback";
    }
  }

  await fs.cp(repoRoot, targetDir, {
    recursive: true,
    force: true,
    filter(source) {
      const base = path.basename(source);
      return base !== ".git" && base !== ".DS_Store";
    },
  });
  return "copied";
}

async function updateMarketplace(marketplacePath, pluginName, category) {
  let marketplace = {
    name: "local",
    interface: {
      displayName: "Local",
    },
    plugins: [],
  };

  if (await pathExists(marketplacePath)) {
    try {
      const raw = await fs.readFile(marketplacePath, "utf8");
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        marketplace = {
          name: typeof parsed.name === "string" && parsed.name ? parsed.name : "local",
          interface:
            parsed.interface && typeof parsed.interface === "object"
              ? parsed.interface
              : { displayName: "Local" },
          plugins: Array.isArray(parsed.plugins) ? parsed.plugins : [],
        };
      }
    } catch {
      // Fall back to a clean local marketplace file.
    }
  }

  if (!marketplace.interface || typeof marketplace.interface !== "object") {
    marketplace.interface = { displayName: "Local" };
  }
  if (typeof marketplace.interface.displayName !== "string" || !marketplace.interface.displayName) {
    marketplace.interface.displayName = "Local";
  }

  const entry = {
    name: pluginName,
    source: {
      source: "local",
      path: `./plugins/${pluginName}`,
    },
    policy: {
      installation: "AVAILABLE",
      authentication: "ON_INSTALL",
    },
    category,
  };

  const nextPlugins = marketplace.plugins.filter((plugin) => plugin?.name !== pluginName);
  nextPlugins.push(entry);
  marketplace.plugins = nextPlugins;

  await fs.writeFile(marketplacePath, `${JSON.stringify(marketplace, null, 2)}\n`, "utf8");
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const manifest = await loadManifest(options.repoRoot);
  const pluginName = manifest.name;
  const category = manifest.interface?.category ?? "Productivity";
  const targetDir = path.join(options.pluginsDir, pluginName);
  const marketplacePath = path.join(options.marketplaceDir, "marketplace.json");

  await ensureDir(options.pluginsDir);
  const installState = await installTarget(targetDir, options.repoRoot, options.mode, options.force);
  await updateMarketplace(marketplacePath, pluginName, category);

  process.stdout.write(
    `${JSON.stringify(
      {
        pluginName,
        repoRoot: options.repoRoot,
        marketplacePath,
        pluginsDir: options.pluginsDir,
        installedPath: targetDir,
        mode: options.mode,
        status: installState,
      },
      null,
      2,
    )}\n`,
  );
}

await main();
