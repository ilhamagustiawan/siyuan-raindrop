# SiYuan Raindrop Feature Plan

Port useful Raindrop.io workflows from the vendored Obsidian plugins into this SiYuan plugin with small, testable slices.

## Split Plans

- `docs/plans/01-architecture.md`: target modules and boundaries.
- `docs/plans/02-connection-import-sync.md`: token, collection import, duplicate prevention, incremental sync.
- `docs/plans/03-highlights-templates.md`: highlights, annotations, templates, metadata.
- `docs/plans/04-content-assets.md`: archive extraction, article content, attachments, covers.
- `docs/plans/05-explorer-automation.md`: dock explorer, note-aware search, delete sync, auto-sync.

## Verification

- Run `pnpm run format:check`.
- Run `pnpm run lint`.
- Run `pnpm run build`.
- Manually test token verify, collection fetch, first import, incremental sync, and duplicate prevention.

## References

- `vendor/make-it-rain`
- `vendor/raindrop-io`
- `vendor/obsidian-raindrop-highlights`
