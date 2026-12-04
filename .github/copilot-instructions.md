Follow [AGENTS.md](../AGENTS.md) in the repository root. The most important rules:

- Browser-only app: no server, analytics, trackers or external resources. The only network requests are Google sign-in and People API calls.
- Every UI string is translated into all languages under `src/i18n/` (`en`, `fi`, `de`, `pt`).
- Before a pull request: `npm run format:check && npm run typecheck && npm test && npm run build`.
- UI changes are checked in Chromium and WebKit, and the pull request description includes screenshots, uploaded in GitHub's editor. Never commit screenshots.
- When data handling changes, update `public/privacy.html`.
- Never commit personal data or credentials.

When reviewing pull requests, also check that UI changes come with screenshots and that new strings exist in every language.
