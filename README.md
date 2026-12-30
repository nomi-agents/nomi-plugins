# nomi-agents/nomi-plugins

[![CI](https://github.com/nomi-agents/nomi-plugins/actions/workflows/ci.yml/badge.svg)](https://github.com/nomi-agents/nomi-plugins/actions/workflows/ci.yml)
[![Catalog Release](https://img.shields.io/github/v/release/nomi-agents/nomi-plugins?label=catalog&style=flat)](https://github.com/nomi-agents/nomi-plugins/releases/tag/catalog)
[![License: MIT](https://img.shields.io/github/license/nomi-agents/nomi-plugins?style=flat)](LICENSE)
[![Website](https://img.shields.io/badge/website-withnomi.app-FB9466?style=flat)](https://withnomi.app)

Official standalone marketplace for **[Nomi · 诺米](https://withnomi.app)** declarative **model-provider plugins** (zero executable code) and starter templates.  
Nomi 官方与社区模型供应商插件市场（纯声明式、零可执行代码）。

> Default catalog URL: `https://github.com/nomi-agents/nomi-plugins/releases/download/catalog/catalog.json`

## Included Providers & Templates · 收录内容

| ID | Tier | Description |
| --- | --- | --- |
| `opencode-go` | Verified | OpenCode Go subscription inference endpoint (Chat / Responses / Anthropic Messages) |
| `openrouter` | Verified | Unified gateway accessing hundreds of models through one API key |
| `siliconflow` | Verified | High-throughput multi-model inference platform |
| `template.provider.relay` | Starter Template | Minimal declarative provider plugin template for `npm run init` |

## Zero-Conflict PR Quickstart · 零冲突贡献流程

No `dist/` bundles or generated `catalog.json` are committed to Git; GitHub Actions validates every PR and automatically publishes the `catalog` Release after merge.

```bash
# 1. Scaffold a new provider plugin (Node >= 22, zero dependencies)
npm run init -- my-relay --name "My Relay"

# 2. Validate security boundaries and run unit tests
npm run validate && npm test

# 3. Open a pull request — see CONTRIBUTING.md for details
```

You can also maintain a plugin in your own repository and submit a pinned 40-char commit SHA pointer under `catalog/<id>.json`.  
你也可以将插件源码维护在独立仓库中，在 `catalog/<id>.json` 提交锁定 40 位 Commit SHA 与 `sha256` 的指针。

Test locally in **Nomi Desktop → Settings → Plugin Marketplace → Load local plugin**.  
在 Nomi 客户端中进入 **设置 → 插件市场 → 加载本地插件** 即可实时生效并测试。

See [CONTRIBUTING.md](./CONTRIBUTING.md) for security rules and full specs.

## Nomi Ecosystem · 生态仓库

| Repository | Description |
| --- | --- |
| [`nomi-agents/nomi`](https://github.com/nomi-agents/nomi) | Main desktop & mobile app, unified local gateway, Agent Board & Swarm |
| [`nomi-agents/nomi-characters`](https://github.com/nomi-agents/nomi-characters) | Desktop character plugins & templates |
| [`nomi-agents/nomi-themes`](https://github.com/nomi-agents/nomi-themes) | Workbench themes, visual suites & starter templates |
| [`nomi-agents/nomi-plugins`](https://github.com/nomi-agents/nomi-plugins) | Declarative model-provider plugins & starter template (this repo) |
| [`nomi-agents/nomi-workbench`](https://github.com/nomi-agents/nomi-workbench) | Workbench extensions (Spatial Canvas, Artifact Library, …) |
