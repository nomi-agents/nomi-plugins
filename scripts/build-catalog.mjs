#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

import {
  buildBundlePayload,
  COMMIT_SHA_RE,
  DEFAULT_CATALOG_BASE_URL,
  DEFAULT_REPO,
  resolveInRepoTier,
  sha256Hex,
  stripManifestTier,
  validateCatalogEntry,
  validateManifest,
} from './lib.mjs';
import { checkLocalPluginDir } from './validate.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PLUGINS_DIR = path.join(ROOT, 'plugins');
const CATALOG_DIR = path.join(ROOT, 'catalog');
const DEFAULT_OUT = path.join(ROOT, 'dist');

function currentRepoCommit() {
  if (process.env.GITHUB_SHA && COMMIT_SHA_RE.test(process.env.GITHUB_SHA)) {
    return process.env.GITHUB_SHA;
  }
  try {
    const out = execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: ROOT,
      encoding: 'utf8',
    }).trim();
    if (COMMIT_SHA_RE.test(out)) return out;
  } catch {
    // ignore outside git checkout
  }
  return '';
}

async function fetchPinnedFile(entry, relFile) {
  const sub = entry.path && entry.path !== '.' ? `${entry.path.replace(/^\/+|\/+$/g, '')}/` : '';
  const url = `https://raw.githubusercontent.com/${entry.repo}/${entry.commit}/${sub}${relFile}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`${entry.id}: failed to fetch ${url} (HTTP ${res.status})`);
  }
  return Buffer.from(await res.arrayBuffer());
}

async function loadExternalEntry(entry) {
  const errs = validateCatalogEntry(entry);
  if (errs.length) throw new Error(`${entry.id ?? 'unknown'}: ${errs.join('; ')}`);

  const manifestBuf = await fetchPinnedFile(entry, 'nomi-plugin.json');
  if (sha256Hex(manifestBuf) !== entry.sha256['nomi-plugin.json']) {
    throw new Error(`${entry.id}: nomi-plugin.json sha256 mismatch`);
  }
  const manifest = stripManifestTier(JSON.parse(manifestBuf.toString('utf8')));
  if (manifest.id !== entry.id) {
    throw new Error(`${entry.id}: manifest id ${manifest.id} does not match catalog id`);
  }

  let svgText = '';
  if (manifest.icon?.file) {
    const iconFile = manifest.icon.file;
    if (!entry.sha256[iconFile]) {
      throw new Error(`${entry.id}: sha256[${JSON.stringify(iconFile)}] missing in catalog entry`);
    }
    const iconBuf = await fetchPinnedFile(entry, iconFile);
    if (sha256Hex(iconBuf) !== entry.sha256[iconFile]) {
      throw new Error(`${entry.id}: ${iconFile} sha256 mismatch`);
    }
    svgText = iconBuf.toString('utf8');
  }

  const mErrs = validateManifest(manifest, { svgText: manifest.icon?.file ? svgText : undefined });
  if (mErrs.length) throw new Error(`${entry.id}: ${mErrs.join('; ')}`);

  const bundle = buildBundlePayload(entry, manifest, svgText, entry.commit);
  const bundleText = `${JSON.stringify(bundle, null, 2)}\n`;
  const bundleBuf = Buffer.from(bundleText, 'utf8');
  return {
    entry,
    manifest,
    svgText,
    commit: entry.commit,
    bundle,
    bundleText,
    bundleSha256: sha256Hex(bundleBuf),
    bundleSize: bundleBuf.length,
    inRepo: false,
  };
}

export function loadInRepoEntries({
  pluginsDir = PLUGINS_DIR,
  repo = DEFAULT_REPO,
  repoCommit = currentRepoCommit(),
} = {}) {
  if (!fs.existsSync(pluginsDir)) return [];
  const dirs = fs
    .readdirSync(pluginsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
  return dirs.map((dirName) => {
    const checked = checkLocalPluginDir(path.join(pluginsDir, dirName));
    if (checked.manifest.id !== dirName) {
      throw new Error(
        `plugins/${dirName}: directory name must match manifest id ${JSON.stringify(checked.manifest.id)}`,
      );
    }
    const entry = {
      schemaVersion: 1,
      id: checked.manifest.id,
      kind: checked.manifest.kind,
      tier: resolveInRepoTier(checked.rawManifest),
      repo,
      commit: repoCommit,
      path: `plugins/${dirName}`,
      version: checked.manifest.version,
      name: checked.manifest.name,
      description: checked.manifest.description,
      locales: checked.manifest.locales ?? {},
      author: checked.manifest.author,
      license: checked.manifest.license,
      homepage: checked.manifest.homepage ?? '',
      sha256: checked.sha256,
    };
    const bundle = buildBundlePayload(entry, checked.manifest, checked.svgText, repoCommit);
    const bundleText = `${JSON.stringify(bundle, null, 2)}\n`;
    const bundleBuf = Buffer.from(bundleText, 'utf8');
    return {
      entry,
      manifest: checked.manifest,
      svgText: checked.svgText,
      commit: repoCommit,
      bundle,
      bundleText,
      bundleSha256: sha256Hex(bundleBuf),
      bundleSize: bundleBuf.length,
      inRepo: true,
    };
  });
}

export async function buildCatalog({
  pluginsDir = PLUGINS_DIR,
  catalogDir = CATALOG_DIR,
  repo = DEFAULT_REPO,
  baseUrl = DEFAULT_CATALOG_BASE_URL,
  repoCommit = currentRepoCommit(),
} = {}) {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const inRepoLoaded = loadInRepoEntries({ pluginsDir, repo, repoCommit });
  const seedLoaded = loadInRepoEntries({ pluginsDir, repo, repoCommit: '' });

  const externalLoaded = [];
  if (fs.existsSync(catalogDir)) {
    const files = fs
      .readdirSync(catalogDir)
      .filter((name) => name.endsWith('.json'))
      .sort();
    for (const file of files) {
      const data = JSON.parse(fs.readFileSync(path.join(catalogDir, file), 'utf8'));
      externalLoaded.push(await loadExternalEntry(data));
    }
  }

  const all = [...inRepoLoaded, ...externalLoaded].sort((a, b) =>
    a.entry.id.localeCompare(b.entry.id),
  );

  const plugins = [];
  const files = [];
  for (const loaded of all) {
    const fileName = `${loaded.entry.id}-${loaded.bundleSha256.slice(0, 12)}.json`;
    files.push({ name: fileName, content: loaded.bundleText });
    plugins.push({
      id: loaded.entry.id,
      kind: loaded.entry.kind,
      tier: loaded.entry.tier,
      repo: loaded.entry.repo,
      commit: loaded.commit,
      path: loaded.entry.path || '.',
      version: loaded.manifest.version,
      name: loaded.manifest.name,
      description: loaded.manifest.description,
      locales: loaded.manifest.locales ?? loaded.entry.locales ?? {},
      author: loaded.manifest.author,
      license: loaded.manifest.license,
      homepage: loaded.manifest.homepage ?? loaded.entry.homepage ?? '',
      iconSvg: loaded.svgText,
      iconMono: Boolean(loaded.manifest.icon?.mono ?? true),
      bundleFile: fileName,
      bundleUrl: `${cleanBase}/${fileName}`,
      bundleSize: loaded.bundleSize,
      bundleSha256: loaded.bundleSha256,
    });
  }

  const seedPlugins = seedLoaded
    .sort((a, b) => a.entry.id.localeCompare(b.entry.id))
    .map((loaded) => ({
      id: loaded.entry.id,
      kind: loaded.entry.kind,
      tier: loaded.entry.tier,
      repo: loaded.entry.repo,
      commit: '',
      path: loaded.entry.path,
      version: loaded.manifest.version,
      name: loaded.manifest.name,
      description: loaded.manifest.description,
      locales: loaded.manifest.locales ?? {},
      author: loaded.manifest.author,
      license: loaded.manifest.license,
      homepage: loaded.manifest.homepage ?? '',
      iconSvg: loaded.svgText,
      iconMono: Boolean(loaded.manifest.icon?.mono ?? true),
      bundleSha256: loaded.bundleSha256,
      manifest: loaded.manifest,
    }));

  return {
    catalog: {
      schemaVersion: 1,
      generatedAt: new Date().toISOString(),
      plugins,
    },
    seed: {
      schemaVersion: 1,
      plugins: seedPlugins,
    },
    files,
  };
}

async function main() {
  const { values } = parseArgs({
    options: {
      out: { type: 'string', default: DEFAULT_OUT },
      'base-url': { type: 'string' },
    },
  });

  const { catalog, seed, files } = await buildCatalog({
    baseUrl: values['base-url'] ?? DEFAULT_CATALOG_BASE_URL,
  });
  fs.mkdirSync(values.out, { recursive: true });
  for (const f of files) {
    fs.writeFileSync(path.join(values.out, f.name), f.content);
  }
  fs.writeFileSync(path.join(values.out, 'catalog.json'), `${JSON.stringify(catalog, null, 2)}\n`);
  fs.writeFileSync(
    path.join(values.out, 'seed_catalog.json'),
    `${JSON.stringify(seed, null, 2)}\n`,
  );
  console.log(`Built ${catalog.plugins.length} provider plugin(s) into ${values.out}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
