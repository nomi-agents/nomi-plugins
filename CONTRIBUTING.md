# 贡献指南 / Contributing

欢迎向 **Nomi 模型供应商插件市场（`nomi-agents/nomi-plugins`）** 提交纯声明式、零可执行代码的供应商插件！

本仓库采用**零冲突 PR 结构**：无需提交 `dist/` 或 `catalog.json`，CI 会在合并到 `main` 后自动校验、打包并发布至 GitHub Release `catalog`。

---

## 方式 A：直接提交到本仓库（推荐）

适合绝大多数声明式供应商插件：

```bash
# 1. 从模板生成新插件目录（仅依赖 Node >= 22，无需 npm install）
npm run init -- my-relay --name "My Relay"

# 2. 编辑 plugins/my-relay/nomi-plugin.json 与 plugins/my-relay/icon.svg
# 3. 运行安全校验与单元测试
npm run validate
npm test
```

## 方式 B：在独立仓库维护并提交索引指针

如果你希望把插件源码留在自己的 GitHub 仓库中：

```bash
node scripts/validate.mjs --dir /path/to/my-relay
```

将输出的模板保存为 `catalog/<id>.json`，**必须锁定 40 位十六进制 Commit SHA 与精确的 `sha256`**（禁止使用 `main` 等浮动分支），然后提交 PR。

---

## 本地导入测试

打开 Nomi Desktop：**设置 → 插件市场**（或 **添加第三方供应商 → 从插件市场添加…**），点击「加载本地插件」选中你的插件目录，即可实时生效并测试。

## 安全与合规红线

- `id` 必须匹配 `^[a-z0-9][a-z0-9-]{1,47}$`，不得占用官方内置厂商 ID（`openai`、`anthropic`、`gemini`、`deepseek` 等）。
- 所有 URL 必须为公网 `https://`，禁止内网/回环地址，不得劫持官方厂商域名。
- `icon.svg` ≤ 16 KiB，禁止 `<script>`、`<foreignObject>`、`on*` 事件属性与外链。
- `license` 仅限开源许可证白名单（MIT、Apache-2.0、BSD、ISC、CC0 等）。
- 请勿在 `nomi-plugin.json` 中填写真实 API Key。

---

## Quick Start (English)

1. Run `npm run init -- <plugin-id> --name "Display Name"` (zero dependencies, Node >= 22).
2. Edit `plugins/<plugin-id>/nomi-plugin.json` and `icon.svg`.
3. Run `npm run validate && npm test` (or validate an external repo directory with `node scripts/validate.mjs --dir <path>` and add `catalog/<plugin-id>.json` pinned to a 40-char commit SHA).
4. Open a pull request. After merge, GitHub Actions publishes `catalog.json` and verified plugin bundles to the `catalog` Release.
