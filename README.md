# SiYuan Raindrop

Import and sync Raindrop.io bookmarks into SiYuan.

## Current Features

* Personal API token verification.
* Full, incremental, and single-item sync commands.
* One SiYuan document per bookmark.
* Dedupe by `raindrop_id`.
* Raindrop attrs for URL, type, tags, collection, created, updated, highlights.
* Configurable title/body templates.
* Dock explorer with search, refresh, and import action.
* Optional archive/article/assets/covers toggles kept disabled by default.

## Development

```bash
pnpm i
pnpm run dev
pnpm run build
pnpm run format:check
```

## Notes

Token is stored only in local plugin settings. SiYuan writes go through kernel APIs; no raw writes into SiYuan data.
