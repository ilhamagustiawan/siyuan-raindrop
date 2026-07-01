# Explorer And Automation Plan

## Explorer

- Add SiYuan dock panel for Raindrop browsing.
- Support search, browse all, refresh, load more, collection filter, and tag filter.
- Render bookmark cards with title, excerpt, tags, cover, source link, and import action.
- Add tag click behavior: filter explorer, search SiYuan, or no-op.

## Note-Aware Search

- Read current SiYuan document tags and external links.
- Build Raindrop query from tags and links.
- Use `match:OR` when several note-derived filters exist.
- Warn in settings that note-derived tags/links may be sent to Raindrop.

## Delete Sync

- Add optional delete sync from Raindrop to SiYuan.
- Use trash-style behavior where SiYuan API supports it.
- Default delete sync off.
- Match deletes by `raindrop_id` only.

## Automation

- Add auto-sync interval.
- Add last-sync status command.
- Add sync notices for success, partial failure, and failed collections.
- Keep auto-sync incremental only.
