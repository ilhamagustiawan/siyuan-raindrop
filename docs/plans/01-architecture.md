# Architecture Plan

## Goal

Keep Raindrop integration isolated from SiYuan UI and kernel calls. Domain code should be testable without plugin runtime.

## Target File Map

- `src/index.ts`: plugin bootstrap, commands, settings tab, dock entry.
- `src/kernel.ts`: SiYuan kernel API calls for docs, attrs, files, and assets.
- `src/raindrop/api.ts`: Raindrop REST client, token check, pagination, rate-limit retry.
- `src/raindrop/types.ts`: validated Raindrop domain types.
- `src/raindrop/settings.ts`: typed settings, migrations, defaults.
- `src/raindrop/collections.ts`: collection tree, groups, subcollection selection.
- `src/raindrop/sync.ts`: full sync, incremental sync, current-item sync.
- `src/raindrop/highlights.ts`: append/overwrite highlight merge logic.
- `src/raindrop/templates.ts`: note title/body rendering and default templates.
- `src/raindrop/assets.ts`: archive fetch, article extraction, attachment download.
- `src/ui/settings.ts`: token, sync, template, and collection settings UI.
- `src/ui/import-modal.ts`: filtered manual import UI.
- `src/ui/explorer.ts`: dock panel for browsing/searching Raindrop.
- `src/i18n/en.json`, `src/i18n/zh-CN.json`: all user-facing text.

## Boundaries

- Raindrop modules return typed values and structured errors.
- Kernel module owns all SiYuan writes.
- UI modules translate user actions into domain calls.
- No raw file writes into SiYuan data; use kernel APIs.
