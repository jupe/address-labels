# Instructions for AI coding agents

These rules apply to every AI assistant working in this repository (Claude Code, GitHub Copilot, Codex and others). Human contributors: see [CONTRIBUTING.md](CONTRIBUTING.md); the same rules apply.

## The project

Address labels is a browser-only app that prints postal addresses on label sheets. Sources: Google Contacts, CSV/Excel/ODS files, vCard files, pasted text, the phone's contact picker, manual entry. Stack: Vite, TypeScript, Preact, jsPDF, Vitest, Prettier. It is deployed to GitHub Pages: https://jupe.github.io/address-labels/

- `src/core/`: pure logic (addresses, layout, PDF, import, lists, households, storage), unit-tested next to the code.
- `src/google/`: Google Identity Services and People API calls.
- `src/ui/`: Preact components. Steps: recipients, label sheet, preview, stamps.
- `src/i18n/`: translations (`en` is the reference; `fi`, `de`, `pt`).
- `public/`: PWA files (manifest, icons, `sw.js`), `privacy.html`, `terms.html`.

## Hard rules

- **Privacy.** No server, analytics, trackers, cookies, external fonts or CDNs. The only network requests are the user's own Google sign-in and People API calls. User data stays in the browser (`localStorage`, prefix `address-labels:`). The service worker handles only same-origin GET requests and never caches Google requests.
- **When data handling changes** (new data source, new stored data, new export), update `public/privacy.html` in the same pull request.
- **One file.** `npm run build` produces a self-contained `dist/index.html` and the offline copy `dist/address-labels.html`. The offline copy must keep working when opened from disk (`file://`) with no network.
- **Every UI string is translated** into all languages under `src/i18n/`. Plurals use `{ one, other }`; keep `{placeholders}` identical. `npm test` checks this.
- **Never commit** personal data (real addresses, exports, PDFs), credentials, `.env` files or build output.

## Before opening a pull request

```bash
npm run format:check && npm run typecheck && npm test && npm run build
```

- Add or update unit tests in `src/core/` for logic changes.
- **Check UI changes in a real browser engine, both Chromium and WebKit** (e.g. Playwright). Safari renders some controls differently from Chrome; check light and dark themes and a phone-sized viewport (390 × 844) when layout changes.

## Git and pull requests

- `main` is protected: work on a branch and open a pull request. Use [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `ci:`, `build:`, `style:`).
- Follow `.github/pull_request_template.md`: what and why, then the checklist ticked honestly. Say what was not tested.
- **If the change affects the UI, the pull request description must include screenshots** of the changed views (before/after when it changes existing UI). Upload them as described below.

### Screenshots in pull requests

Screenshots are stored on the orphan branch `pr-assets`, never on `main` or feature branches, and embedded from there:

```bash
# once: a worktree of the assets branch next to the repository
git fetch origin pr-assets && git worktree add ../address-labels-pr-assets pr-assets

# per pull request
mkdir -p ../address-labels-pr-assets/pr/<branch-name>
cp <screenshots>.png ../address-labels-pr-assets/pr/<branch-name>/
git -C ../address-labels-pr-assets add -A
git -C ../address-labels-pr-assets commit -m "assets: <branch-name>"
git -C ../address-labels-pr-assets push origin pr-assets
```

Then embed each image in the description:

```markdown
![Short description](https://raw.githubusercontent.com/jupe/address-labels/pr-assets/pr/<branch-name>/<file>.png)
```

Use demo data (the app's sample addresses) or invented names in screenshots, never real people's addresses.

To change the description of an existing pull request, `gh pr edit --body-file` may fail with a "Projects (classic)" error. Use the REST API instead:

```bash
gh api -X PATCH repos/jupe/address-labels/pulls/<number> -F body=@description.md
```
