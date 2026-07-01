# Raindrop Implementation Status

## Done

* Replaced sample plugin entry with Raindrop bootstrap, commands, settings, dock.
* Added typed Raindrop modules: API client, settings, types, sync, templates, highlights, assets placeholder.
* Added SiYuan kernel boundary for doc create/update, attrs, attr lookup, asset upload placeholder.
* Added local settings for token, import path, collection ids, subcollections, sync/import/highlight modes, templates, optional content, note-aware search, delete sync, auto-sync.
* Added commands:
  * Verify Raindrop token
  * Import Raindrop bookmarks
  * Sync Raindrop from last sync
  * Full sync Raindrop
  * Sync current Raindrop item
  * Open current Raindrop item
  * Raindrop last sync status
* Added Raindrop REST client with token verify, collection fetch, bookmark pagination, single item fetch, one retry for 429.
* Added first import and sync path: render Markdown, create/update doc, set Raindrop attrs, dedupe by `raindrop_id`.
* Added dock explorer with search, refresh, source link, import action.
* Updated plugin metadata, i18n, styles, README files.
* Verified changed files with ESLint, dprint check, kernel webpack build, app webpack build.

## Partial

* Collection selection exists as comma-separated IDs, not picker/tree UI.
* Incremental sync tracks last sync and sends `lastUpdate` filter, but needs real Raindrop validation.
* Highlight metadata and rendering exist, but append merge into existing local content is not implemented.
* Optional archive/article/assets/covers settings exist, but downloader is guarded TODO with warning.
* Auto-sync exists and runs incremental only, but no status UI beyond command notices.
* Open current Raindrop item uses current doc `custom-raindrop_url`; needs SiYuan runtime validation.

## Left

* Real collection picker with include-subcollections tree.
* Highlight append/overwrite merge that preserves local content in append mode.
* Archive HTML fetch and Markdown conversion.
* Article extraction into section or child doc.
* Attachment download for PDFs, EPUBs, images, audio, video.
* Cover/banner metadata and optional local cover asset embed.
* Asset dedupe by content hash or remote URL key.
* Note-aware search from current document tags/links, with opt-in warning.
* Delete sync: trash-style SiYuan delete, disabled by default, match only by `raindrop_id`.
* Last-sync status view with failed collection detail.
* Manual SiYuan runtime test with real token/workspace.

## Verification Commands

```bash
./node_modules/.bin/eslint src --max-warnings=0
DPRINT_CACHE_DIR=/Users/agustiawan/Developer/personal/siyuan-raindrop/tmp/dprint-cache ./node_modules/.bin/dprint check README.md README.zh-CN.md package.json plugin.json src/index.ts src/kernel.ts src/index.scss src/i18n/en.json src/i18n/zh-CN.json src/raindrop/api.ts src/raindrop/assets.ts src/raindrop/collections.ts src/raindrop/highlights.ts src/raindrop/result.ts src/raindrop/settings.ts src/raindrop/sync.ts src/raindrop/templates.ts src/raindrop/types.ts src/ui/explorer.ts src/ui/import-modal.ts src/ui/settings.ts
./node_modules/.bin/webpack --config webpack.kernel.config.js --mode production
./node_modules/.bin/webpack --config webpack.config.js --mode production
```
