#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

import {
  sha256Hex,
  stripManifestTier,
  validateCatalogEntry,
  validateManifest,
} from './lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PLUGINS_DIR = path.join(ROOT, 'plugins');
const CATALOG_DIR = path.join(ROOT, 'catalog');
const TEMPLATE_DIR = path.join(ROOT, 'templates', 'template.provider.relay');

export function checkLocalPluginDir(dirPath) {
  const absDir = path.resolve(dirPath);
  const manifestPath = path.join(absDir, 'nomi-plugin.json');
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`${manifestPath}: nomi-plugin.json not found`);
  }
  const manifestBuf = fs.readFileSync(manifestPath);
  const rawManifest = JSON.parse(manifestBuf.toString('utf8'));
  const manifest = stripManifestTier(rawManifest);
  const sha256 = {
    'nomi-plugin.json': sha256Hex(manifestBuf),
  };

  let svgText;
  if (manifest.icon?.file) {
    const iconFile = manifest.icon.file;
    const iconPath = path.resolve(absDir, iconFile);
    if (!iconPath.startsWith(absDir + path.sep) || !fs.existsSync(iconPath)) {
      throw new Error(`icon file not found or outside plugin directory: ${iconFile}`);
    }
    const iconBuf = fs.readFileSync(iconPath);
    svgText = iconBuf.toString('utf8');
    sha256[iconFile] = sha256Hex(iconBuf);
  }

  const errs = validateManifest(manifest, { svgText });
  if (errs.length) {
    throw new Error(errs.join('\n'));
  }

  return {
    manifest,
    rawManifest,
    svgText: svgText ?? '',
    sha256,
    catalogTemplate: {
      schemaVersion: 1,
      id: manifest.id,
      kind: manifest.kind,
      tier: 'community',
      repo: '<your-github-owner>/<your-plugin-repo>',
      commit: '<40-char-git-commit-sha>',
      path: '.',
      version: manifest.version,
      name: manifest.name,
      description: manifest.description,
      locales: manifest.locales ?? {},
      author: manifest.author,
      license: manifest.license,
      ...(manifest.homepage ? { homepage: manifest.homepage } : {}),
      sha256,
    },
  };
}

export function validateRepository({
  pluginsDir = PLUGINS_DIR,
  catalogDir = CATALOG_DIR,
  templateDir = TEMPLATE_DIR,
} = {}) {
  const seenIds = new Set();
  let inRepoCount = 0;
  let externalCount = 0;

  if (fs.existsSync(pluginsDir)) {
    const dirs = fs
      .readdirSync(pluginsDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();
    for (const dirName of dirs) {
      const res = checkLocalPluginDir(path.join(pluginsDir, dirName));
      if (res.manifest.id !== dirName) {
        throw new Error(
          `plugins/${dirName}: directory name must match manifest id ${JSON.stringify(res.manifest.id)}`,
        );
      }
      if (seenIds.has(res.manifest.id)) {
        throw new Error(`duplicate plugin id ${JSON.stringify(res.manifest.id)}`);
      }
      seenIds.add(res.manifest.id);
      inRepoCount += 1;
    }
  }

  if (fs.existsSync(catalogDir)) {
    const files = fs
      .readdirSync(catalogDir)
      .filter((name) => name.endsWith('.json'))
      .sort();
    for (const file of files) {
      const expectedId = file.slice(0, -5);
      const entry = JSON.parse(fs.readFileSync(path.join(catalogDir, file), 'utf8'));
      const errs = validateCatalogEntry(entry);
      if (entry.id !== expectedId) {
        errs.push(`filename ${file} must match id ${JSON.stringify(entry.id)}`);
      }
      if (seenIds.has(entry.id)) {
        errs.push(`duplicate plugin id ${JSON.stringify(entry.id)}`);
      }
      if (errs.length) {
        throw new Error(`catalog/${file}: ${errs.join('; ')}`);
      }
      seenIds.add(entry.id);
      externalCount += 1;
    }
  }

  if (inRepoCount + externalCount === 0) {
    throw new Error('At least one plugin in plugins/ or catalog/ is required');
  }

  if (templateDir && fs.existsSync(templateDir)) {
    checkLocalPluginDir(templateDir);
  }

  return { inRepoCount, externalCount, total: inRepoCount + externalCount };
}

function main() {
  const { values } = parseArgs({
    options: {
      dir: { type: 'string' },
    },
  });

  if (values.dir) {
    const res = checkLocalPluginDir(values.dir);
    console.log(`Plugin "${res.manifest.id}" (${res.manifest.version}) passed validation.`);
    console.log(`\nExternal catalog PR entry template (catalog/${res.manifest.id}.json):`);
    console.log(JSON.stringify(res.catalogTemplate, null, 2));
    return;
  }

  const res = validateRepository();
  console.log(
    `Validated ${res.total} provider plugin(s) (${res.inRepoCount} in-repo, ${res.externalCount} external) and starter template.`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
