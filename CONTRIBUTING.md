# Contributing

Using an AI assistant? It should follow [AGENTS.md](AGENTS.md); `CLAUDE.md` and `.github/copilot-instructions.md` point to it.

Thanks for helping! Bug reports, new label sheets, translations and code are all welcome.

## Ground rules

- **Privacy is a feature.** The app must keep working without a server. Don't add analytics, trackers, external fonts or CDNs, or any request other than the user's own Google sign-in and People API calls.
- **One file.** `npm run build` must still produce a single self-contained `dist/index.html`. Keep an eye on the bundle size that CI reports.
- **All UI text is translated.** Add new strings to `src/i18n/en.ts` and to every other language (`fi`, `de`, `pt`). The compiler and `npm test` fail if a key or `{placeholder}` is missing.

## Development

Requires Node.js 22.22, 24.15 or 26+ (CI uses 26, the current LTS).

```bash
npm install
npm run dev           # http://localhost:5173
npm test              # unit tests (Vitest)
npm run typecheck
npm run format        # Prettier
npm run build         # → dist/index.html
```

Before opening a pull request, run `npm run format:check && npm run typecheck && npm test && npm run build`. CI runs the same checks.

Pure logic lives in `src/core/` and has unit tests next to it. Please add a test when you change formatting, importing, layout or stamp rules. UI components are in `src/ui/`.

## Common contributions

### A new label sheet

Add it to `src/core/presets.ts`. All measurements are in millimetres, taken from the manufacturer's data sheet: label width and height, number of columns and rows, the gaps between labels and, if the grid is not centred on the page, the top and left margins. Include the product codes people search for (also compatible codes from other brands). `npm test` checks that the sheet fits on the page.

If you have printed a test page on the sheet, mention that in the pull request.

### A new language

1. Copy `src/i18n/fi.ts` to `src/i18n/<code>.ts`, rename the exported `fi` dictionary to your language code, and translate the values using `src/i18n/en.ts` as the reference. Keep `{placeholders}` as they are.
2. In `src/i18n/index.ts`, import the new dictionary, extend the `Lang` union with the new code, and add entries to `LANGUAGES` and `DICTIONARIES`.
3. Optionally add column-heading aliases for spreadsheet import in `src/core/importer.ts`.

### Address formatting for a country

Country-specific rules are in `src/core/address.ts`, with tests in `address.test.ts`. Please link the postal operator's official addressing guidelines.

## Commits and pull requests

- Keep each pull request to one topic.
- If you change the UI, add screenshots to the pull request description (demo data only, never real addresses).
- Write commit messages in the [Conventional Commits](https://www.conventionalcommits.org/) style used in this repository: `feat: …`, `fix: …`, `docs: …`, `ci: …`, `style: …`.
- Never commit personal data (real address lists, CSV exports, PDFs) or credentials. `.gitignore` blocks the common cases, but please check `git status` before committing.

By contributing you agree that your contributions are licensed under the [MIT License](LICENSE).
