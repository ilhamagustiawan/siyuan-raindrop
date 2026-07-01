# Repository Guidelines

## Project Structure & Module Organization
- `src/index.ts` and `src/kernel.ts` hold the plugin entry points and runtime logic.
- `src/index.scss` contains plugin styles.
- `src/i18n/*.json` stores user-facing strings. Keep `en.json` and `zh-CN.json` in sync.
- Build output is bundled into `package.zip` for SiYuan release use.

## Build, Test, and Development Commands
- `pnpm i` installs deps.
- `pnpm run dev` starts webpack watch for app and kernel bundles.
- `pnpm run build` creates production bundles and `package.zip`.
- `pnpm run format` runs `dprint fmt`.
- `pnpm run format:check` checks formatting only.
- `pnpm run lint` runs ESLint with autofix and cache.

## Coding Style & Naming Conventions
- TypeScript first. `tsconfig.json` uses `noImplicitAny: true`; keep types explicit.
- Match existing file and symbol names: small modules, clear domain names, no broad `utils` dumping ground.
- Use the repo formatters instead of manual style fixes. Run `dprint` before review.
- Keep i18n keys stable and descriptive, e.g. `button.save`, `toast.failed`.

## Testing Guidelines
- No automated test suite is present in this repo.
- Verify changes with the smallest useful check: `pnpm run build` for bundle health, plus `pnpm run format:check` and `pnpm run lint` when touching code.
- If you add tests, keep names close to the code under test and make them deterministic.

## Commit & Pull Request Guidelines
- Git history here is minimal, so no project-specific commit pattern is established.
- Use short, imperative commit subjects, e.g. `fix kernel init` or `update i18n keys`.
- PRs should explain what changed, why, and how it was verified. Include screenshots for UI changes and mention any SiYuan-specific behavior.

## Security & Configuration Tips
- Do not read or write `data` files with raw `fs` calls from plugin code. Use the SiYuan kernel/file APIs instead.
- Keep `plugin.json`, readmes, and `src/i18n/*` aligned when changing user-facing text.
