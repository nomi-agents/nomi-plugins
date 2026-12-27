import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildCatalog } from './build-catalog.mjs';
import { SHA256_RE, validateCatalogEntry, validateManifest, validateSvg } from './lib.mjs';
import { validateRepository } from './validate.mjs';

const validManifest = () => ({
  manifestVersion: 1,
  id: 'acme-gateway',
  kind: 'model-provider',
  version: '1.0.0',
  name: 'Acme Gateway',
  description: 'Acme third-party model gateway.',
  author: 'Acme',
  license: 'MIT',
  homepage: 'https://acme.example.com',
  icon: { file: 'icon.svg', mono: true },
  provider: {
    protocol: 'openai-chat',
    baseURL: 'https://api.acme.example.com/v1',
    urls: { chat: 'https://api.acme.example.com/v1' },
    requiresApiKey: true,
    modelsEndpoint: true,
    hosts: ['api.acme.example.com'],
  },
});

describe('nomi-plugins repository & security validation', () => {
  it('validates repo plugins and builds catalog + seed with valid sha256', async () => {
    const res = validateRepository();
    assert.ok(res.inRepoCount >= 3);

    const built = await buildCatalog({ repoCommit: '' });
    const ids = built.catalog.plugins.map((p) => p.id);
    assert.deepEqual(ids, ['opencode-go', 'openrouter', 'siliconflow']);
    for (const item of built.catalog.plugins) {
      assert.match(item.bundleSha256, SHA256_RE);
      assert.equal(item.repo, 'nomi-agents/nomi-plugins');
      assert.equal(item.path, `plugins/${item.id}`);
      assert.equal(item.tier, 'verified');
    }
    assert.deepEqual(
      built.seed.plugins.map((p) => p.id),
      ['opencode-go', 'openrouter', 'siliconflow'],
    );
  });

  it('requires a 40-char commit SHA for external catalog entries', () => {
    const base = {
      schemaVersion: 1,
      id: 'acme-gateway',
      kind: 'model-provider',
      tier: 'community',
      repo: 'acme/nomi-plugin',
      commit: 'main',
      version: '1.0.0',
      name: 'Acme',
      description: 'Desc',
      author: 'Acme',
      license: 'MIT',
      sha256: { 'nomi-plugin.json': 'a'.repeat(64) },
    };
    assert.ok(
      validateCatalogEntry(base).includes('commit must be a pinned 40-character lowercase hex SHA'),
    );
    assert.deepEqual(
      validateCatalogEntry({ ...base, commit: '0123456789abcdef'.repeat(2) + '01234567' }),
      [],
    );
  });

  it('blocks reserved built-in provider IDs and official hosts', () => {
    const hijackId = validManifest();
    hijackId.id = 'openai';
    assert.ok(validateManifest(hijackId).some((e) => e.includes('reserved')));

    const hijackHost = validManifest();
    hijackHost.provider.urls.chat = 'https://api.anthropic.com/v1';
    hijackHost.provider.hosts = ['api.anthropic.com'];
    assert.ok(validateManifest(hijackHost).some((e) => e.includes('official built-in host')));
  });

  it('blocks private network URLs, non-HTTPS, dangerous SVGs, and forbidden headers', () => {
    const priv = validManifest();
    priv.provider.urls.chat = 'http://192.168.1.10:8080/v1';
    priv.provider.baseURL = 'https://127.0.0.1/v1';
    const errs = validateManifest(priv);
    assert.ok(errs.some((e) => e.includes('https://')));
    assert.ok(errs.some((e) => e.includes('local or private')));

    const badHeader = validManifest();
    badHeader.provider.quirks = { sessionHeader: 'Authorization' };
    assert.ok(validateManifest(badHeader).some((e) => e.includes('forbidden')));

    assert.match(validateSvg('<svg><script>alert(1)</script></svg>'), /forbidden/);
    assert.match(validateSvg('<svg onload="alert(1)"></svg>'), /forbidden/);
    assert.match(validateSvg('<svg><image href="https://evil.com/x.png"/></svg>'), /forbidden/);
    assert.equal(validateSvg('<svg viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>'), null);
  });
});
