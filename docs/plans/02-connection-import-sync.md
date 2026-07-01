# Connection, Import, Sync Plan

## Phase 1: Connection

- Add settings model with API token, default import path, collection ids, and sync mode.
- Add token verify command using Raindrop user endpoint.
- Show clear failure messages for missing token, invalid token, and network failure.
- Store token only in local plugin settings.

## Phase 2: First Import

- Fetch selected collections with pagination.
- Create one SiYuan document per bookmark through kernel APIs.
- Store `raindrop_id`, source URL, collection, tags, created, updated as attrs.
- Sanitize titles and prevent duplicate docs by `raindrop_id`.
- Skip existing docs unless update mode is explicit.

## Phase 3: Incremental Sync

- Track last sync time per collection.
- Add full sync and incremental sync commands.
- Add collection picker with include-subcollections support.
- Support Raindrop search passthrough for advanced filters.
- Handle API rate limits with retry and clear notices.

## Commands

- `Verify Raindrop token`
- `Import Raindrop bookmarks`
- `Sync Raindrop from last sync`
- `Full sync Raindrop`
- `Sync current Raindrop item`
