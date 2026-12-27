# nomi-agents/nomi-plugins

Official standalone marketplace for [Nomi](https://github.com/nomi-agents/nomi) declarative **model-provider plugins** and starter templates.

## Zero-Conflict PR Layout

- `plugins/<id>/` — One directory per in-repo provider plugin (`nomi-plugin.json` + optional `icon.svg`). No `dist/` is committed to Git; CI builds and publishes the `catalog` Release automatically.
- `catalog/<id>.json` — Optional pointer entries for community plugins hosted in external GitHub repositories (pinned to a 40-char commit SHA + file `sha256` digests).
- `templates/template.provider.relay/` — Runnable starter template used by `npm run init -- <plugin-id>`.
- `scripts/` — Zero-dependency `init.mjs`, `validate.mjs`, `build-catalog.mjs`, and `validate.test.mjs` (Node 22/24 built-ins only).

See [CONTRIBUTING.md](./CONTRIBUTING.md) to submit your own provider plugin via PR!
