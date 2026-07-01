# Content And Assets Plan

## Archive Content

- Fetch Raindrop permanent archive content when enabled.
- Convert archive HTML to Markdown before inserting into SiYuan docs.
- Keep import working when archive fetch fails by omitting archive content and surfacing warning.

## Full Article Content

- Add optional article extraction after core import works.
- Store extracted article content in a separate section or child doc.
- Avoid blocking bookmark sync when extraction fails.

## Attachments

- Download PDFs, EPUBs, images, audio, and video when enabled.
- Save assets through SiYuan kernel APIs.
- Handle redirected attachment URLs.
- Keep remote URL fallback when download fails.

## Covers And Banners

- Store cover/banner URL metadata.
- Optionally download cover images into SiYuan assets.
- Embed local cover path in rendered note when available.

## Safety

- Limit download size where possible.
- Log per-asset failures without failing whole sync.
- Avoid duplicate asset downloads by content hash or remote URL key.
