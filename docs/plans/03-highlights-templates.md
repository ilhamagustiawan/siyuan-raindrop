# Highlights And Templates Plan

## Highlights

- Sync highlights and annotations.
- Support append mode for new highlights.
- Support overwrite mode for exact remote state.
- Store highlight ids/signatures to prevent duplicate appended highlights.
- Preserve local content in append mode.
- Add command to open current document's source item in Raindrop.

## Metadata

- Store stable attrs: `raindrop_id`, `raindrop_highlights`, source URL, type, tags, collection, created, updated.
- Keep metadata updates idempotent.
- Make missing remote fields explicit instead of writing vague defaults.

## Templates

- Add default title/body templates.
- Support variables for title, URL, tags, dates, domain, collection path, highlights, annotations, and notes.
- Add content-type templates for article, link, image, video, audio, document, and book.
- Add one-click reset to defaults.
- Add lightweight validation before saving templates.

## Output Rules

- Render Markdown that imports cleanly into SiYuan.
- Escape unsafe content by default.
- Keep custom user text stable across incremental sync when append mode is enabled.
