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
    marketplaceDir: path.join(os.homedir(), ".agents", "plugins"),
    pluginsDir: path.join(os.homedir(), "plugins"),
    repoRoot: defaultRepoRoot,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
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
    throw new Error(`Unknown argument: ${arg}`);
  }

  return options;
}

async function pathExists(filePath) {
  try {
    await fs.lstat(filePath);
    return true;
  } catch {
    return false;
  }
}

async function loadManifest(repoRoot) {
  const manifestPath = path.join(repoRoot, ".codex-plugin", "plugin.json");
  const raw = await fs.readFile(manifestPath, "utf8");
  return JSON.parse(raw);
}

async function updateMarketplace(marketplacePath, pluginName) {
  if (!(await pathExists(marketplacePath))) {
    return false;
  }

  const raw = await fs.readFile(marketplacePath, "utf8");
  const marketplace = JSON.parse(raw);
  const current = Array.isArray(marketplace.plugins) ? marketplace.plugins : [];
  const nextPlugins = current.filter((plugin) => plugin?.name !== pluginName);
  marketplace.plugins = nextPlugins;
  await fs.writeFile(marketplacePath, `${JSON.stringify(marketplace, null, 2)}\n`, "utf8");
  return current.length !== nextPlugins.length;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const manifest = await loadManifest(options.repoRoot);
  const pluginName = manifest.name;
  const installedPath = path.join(options.pluginsDir, pluginName);
  const marketplacePath = path.join(options.marketplaceDir, "marketplace.json");

  const removedMarketplaceEntry = await updateMarketplace(marketplacePath, pluginName);
  const removedInstalledPath = await pathExists(installedPath);
  if (removedInstalledPath) {
    await fs.rm(installedPath, { recursive: true, force: true });
  }

  process.stdout.write(
    `${JSON.stringify(
      {
        pluginName,
        marketplacePath,
        pluginsDir: options.pluginsDir,
        installedPath,
        removedMarketplaceEntry,
        removedInstalledPath,
      },
      null,
      2,
    )}\n`,
  );
}

await main();
