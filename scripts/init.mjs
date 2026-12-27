#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { PLUGIN_ID_RE, RESERVED_PROVIDER_IDS } from './lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TEMPLATE_DIR = path.join(ROOT, 'templates', 'template.provider.relay');
const PLUGINS_DIR = path.join(ROOT, 'plugins');

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    name: { type: 'string' },
  },
});

const id = positionals[0];
if (!id || !PLUGIN_ID_RE.test(id)) {
  console.error('Usage: node scripts/init.mjs <plugin-id> [--name "Display Name"]');
  console.error('plugin-id must match /^[a-z0-9][a-z0-9-]{1,47}$/');
  process.exit(2);
}
if (RESERVED_PROVIDER_IDS.has(id)) {
  console.error(`Error: "${id}" is reserved by built-in Nomi providers.`);
  process.exit(2);
}

const targetDir = path.join(PLUGINS_DIR, id);
if (fs.existsSync(targetDir)) {
  console.error(`Error: ${targetDir} already exists.`);
  process.exit(1);
}

fs.cpSync(TEMPLATE_DIR, targetDir, { recursive: true });
const manifestPath = path.join(targetDir, 'nomi-plugin.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const displayName = values.name?.trim() || id;
manifest.id = id;
manifest.name = displayName;
if (manifest.locales?.en) manifest.locales.en.name = displayName;
if (manifest.locales?.zh) manifest.locales.zh.name = displayName;
fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

console.log(`Created provider plugin scaffold at plugins/${id}/`);
console.log('Next steps:');
console.log(`  1. Edit plugins/${id}/nomi-plugin.json and plugins/${id}/icon.svg`);
console.log('  2. Run: npm run validate && npm test');
console.log('  3. Open a pull request to nomi-agents/nomi-plugins');
