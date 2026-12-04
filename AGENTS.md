# Instructions for AI coding agents

These rules apply to every AI assistant working in this repository (Claude Code, GitHub Copilot, Codex and others). Human contributors: see [CONTRIBUTING.md](CONTRIBUTING.md); the same rules apply.

## The project

Address labels is a browser-only app that prints postal addresses on label sheets. Sources: Google Contacts, CSV/Excel/ODS files, vCard files, pasted text, the phone's contact picker, manual entry. Stack: Vite, TypeScript, Preact, jsPDF, Vitest, Prettier. It is deployed to GitHub Pages: https://jupe.github.io/address-labels/

- `src/core/`: pure logic (addresses, layout, PDF, import, lists, households, storage), unit-tested next to the code.
- `src/google/`: Google Identity Services and People API calls.
- `src/ui/`: Preact components. Steps: recipients, label sheet, preview, stamps.
- `src/i18n/`: translations (`en` is the reference; `fi`, `de`, `pt`).
- `public/`: PWA files (manifest, icons, `sw.js`), `privacy.html`, `terms.html`.

## Scope

What belongs in the app decides how issues are handled. The triage agent reads this section.

**In scope:** getting postal addresses in (contacts, files, pasting, typing), keeping recipient lists (households, duplicates, sent marks, backups), printing them accurately on label sheets and related paper (return-address labels, envelopes), counting postage, translations, accessibility, label sheet presets, and fixes to any of this.

**Out of scope:** servers, user accounts or cloud sync; analytics or tracking; sending mail, email or messages; storing data anywhere but the user's browser and files they save themselves; payments; paid or keyed third-party APIs; printing things that are not addresses (a general label designer).

**Needs the owner's decision first:** a new data source or Google permission, a new runtime dependency, a new step or a large change to the UI, changing defaults or removing a feature, anything touching the privacy policy or terms, and any idea that only partly fits the scope above.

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

### Automated review and merge

Pull requests are reviewed by Copilot and merged automatically once CI passes and Copilot approves. To keep that safe:

- After opening a pull request, turn on auto-merge: `gh pr merge <number> --auto --squash`. Never merge in any other way, and never use admin rights to bypass the rules.
- **Do not turn on auto-merge** when the pull request touches `.github/**`, `AGENTS.md`, `CLAUDE.md`, `public/sw.js`, `public/privacy.html`, `public/terms.html`, `index.html`, `vite.config.ts`, `src/google/**`, or adds or upgrades a runtime dependency (except Dependabot's own minor and patch updates, which its workflow sets to auto-merge; see below). Say in the description that it needs the owner's review.
- Answer every review comment: fix it, or reply with the reason it does not apply. Resolve a thread only after it has been addressed. Never dismiss a review or re-request one to get around it.
- Dependency updates: Dependabot proposes updates a week after release. Minor and patch npm updates merge automatically after CI and Copilot review; a major update becomes an issue and is done as its own pull request; GitHub Actions updates are merged by the owner. Never add a new runtime dependency without the owner's agreement in the issue.
- If CI fails, fix the cause. Never skip, delete or weaken tests or checks to make CI pass.
- Never change repository settings, rulesets, these instructions or the review rules in `.github/copilot-instructions.md` unless the owner asked for that change in their own words.
- Keep each pull request to one topic and small enough to review; the description must match the diff.

### Screenshots in pull requests

Screenshots belong only in the pull request description. **Never commit them or push them to any branch.**

- Upload them in GitHub's web editor: drag and drop or paste the images into the description. GitHub stores them as attachments of the pull request.
- An agent without browser access gives the screenshots to the user and asks them to add them to the description.
- Use demo data (the app's sample addresses) or invented names, never real people's addresses.

To change the description of an existing pull request, `gh pr edit --body-file` may fail with a "Projects (classic)" error. Use the REST API instead:

```bash
gh api -X PATCH repos/jupe/address-labels/pulls/<number> -F body=@description.md
```
