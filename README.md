# Address labels

[![CI](https://github.com/jupe/address-labels/actions/workflows/ci.yml/badge.svg)](https://github.com/jupe/address-labels/actions/workflows/ci.yml) [![Deploy](https://github.com/jupe/address-labels/actions/workflows/pages.yml/badge.svg)](https://github.com/jupe/address-labels/actions/workflows/pages.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**Try it:** <https://jupe.github.io/address-labels/>

Print address labels for postcards and letters. Recipients can come from **Google Contacts labels**, spreadsheets, pasted text or be typed by hand. The app lays them out on standard **label sheets** (A4 or US Letter) and tells you how many stamps you need. It runs entirely in your browser.

- **No backend.** The whole app is one `index.html` that works on GitHub Pages, any static host, or opened straight from your own disk. The build also contains a web app manifest, icons and a small service worker for offline use.
- **Private by design.** Addresses travel only between your browser and Google. Everything else (the address list, settings, your own label sheets and font) is kept in the browser's `localStorage` on your own computer. There are no analytics, cookies or tracking.

<p align="center">
  <img src="docs/screenshots/recipients.png" alt="Step 1: recipients from Google Contacts, a file or pasted text, with the address list" width="49%">
  <img src="docs/screenshots/label-sheet-dark.png" alt="Step 2: label sheet and print settings with a live preview, dark theme" width="49%">
</p>
<p align="center">
  <img src="docs/screenshots/stamps.png" alt="Step 4: how many stamps to buy, by zone and country" width="70%">
</p>

## Features

- **Languages:** Finnish, English, German and Portuguese. The app follows the browser language and can be switched from the top bar.
- **Privacy first:** no server, no analytics, no cookies. Everything is stored only in this browser's local storage, and **Delete all saved data** wipes it in one click.
- **Recipients from anywhere:**
  - **Google Contacts:** one or more contact labels, read-only, duplicates merged.
  - **Files:** CSV/TSV, Excel `.xlsx` and LibreOffice `.ods` by drag & drop. Column headings in Finnish, English, German, Portuguese and Swedish are recognised, as is Google's/Outlook's own CSV export. A column-matching dialog lets you fix the guesses.
  - **Paste:** cells copied from Excel/Sheets, or free text with one address per block separated by empty lines.
  - **By hand:** add or correct any address in a form with country autocomplete, or write the label text freely. Edits never touch your Google contacts.
- **Several lists with "sent" tracking:** keep e.g. _Christmas cards 2026_ and _Wedding invitations_ side by side. Mark recipients as sent (the app offers it right after printing), filter who is still missing, and start next year with **New list from this one**, which copies the recipients but not the sent marks.
- **Sorting** by name, last name, postal code or country. The order applies to the printed labels too, and postal-code and country orders put domestic mail first.
- **vCard contacts (.vcf):** import contact files from the iPhone or Mac Contacts app, iCloud, Google Contacts, Outlook or Android. On iPhone: in Contacts, open Lists, touch and hold a list and choose Export. Contacts already on the list are not added twice.
- **Pick from the phone:** on Android (Chrome) a **Phone** tab opens the phone's own contact picker. Only the people you pick, with their names and postal addresses, come to the app. The tab appears only in browsers that support picking contacts.
- **Households and duplicates:** people at the same address can share one label ("Liisa ja Pekka Virtanen"), saving labels and stamps, and the same name on the list twice (e.g. from Google and a vCard file) is flagged. You review each suggestion; a combined label can be split again, and fetching contacts again does not bring back the people it replaced.
- **Backup and restore:** save all lists, sent marks, settings, own label sheets and your font as one file, and restore it on another device or browser, or in the offline version. Restoring can add to your lists or replace everything.
- **Contacts with several addresses** (home, work, cottage…): pick the one to use per contact. The choice survives fetching contacts again.
- **Checks:** entries missing a street, postal code or city, or with an unrecognised country, are flagged and can be filtered.
- **Label sheets:** 20 ready-made sheets (Avery L71xx, Avery Zweckform 34xx/36xx, US Letter 5160/5163, 70 × 36 mm X2125X), searchable by product code or size, plus an editor for custom sheets (JSON import/export).
- **Label style:** bold name, line spacing, and an optional small sender line (return address) at the top of every label.
- **Fonts:** Helvetica (default, 12 pt), Times or Courier. You can also load your own TrueType font (`.ttf`), which prints every character it contains. Text shrinks automatically when it doesn't fit.
- **Live preview** in real millimetres. Click a label to mark it as already used; partly used sheets work too.
- **Addresses formatted** by Posti/UPU rules ("00100 HELSINKI", foreign country in capitals).
- **Stamp counter:** how many stamps to buy per zone (domestic / Europe / rest of the world, or domestic / international). You can enter stamps per card, stamps already owned, stamps per sheet and price; a per-country breakdown is shown.
- **Printing:** the browser print dialog or a PDF download, a calibration page, and X/Y offsets to correct printer alignment.
- Four steps in tabs (recipients → label sheet → preview → stamps). Light and dark themes; works on phones too.
- **Installable and offline:** on GitHub Pages the app can be installed (Chrome, Edge, Android, or "Add to Home Screen" on iOS) and then works without a network. Only Google sign-in needs a connection.
- **Offline version as one file:** the **Offline version** link at the bottom of the app downloads the whole app as a single `address-labels.html` ([direct link](https://jupe.github.io/address-labels/address-labels.html)). Save it anywhere, even on a USB stick, and open it in any browser: it makes no network requests at all. Google sign-in is not available in that copy, because Google only allows it from the app's web address. Export your contacts from Google Contacts as a CSV file and import that file instead.

## Usage

1. Open the app (GitHub Pages or `dist/index.html`).
2. The app is split into four tabs. The print buttons stay at the bottom the whole time.
   **Step 1 – Recipients:** fetch them from Google, drop a spreadsheet, paste, or add by hand. Check any flagged entries.
3. **Step 2 – Label sheet:** pick your sheet, with a live preview beside it. _Print settings_ covers the sending country, skipping already-used labels, and so on.
4. **Step 3 – Preview:** check the result.
5. **Step 4 – Stamps:** see how many stamps to buy.
6. The first time, print the **calibration page** on plain paper, hold it against a label sheet up to the light, and correct with **Shift X/Y** if needed.
7. **Print.** In the print dialog, choose **100 % / Actual size**, not "Fit to page".

### The same mailing every year

For Christmas cards and other yearly mailings:

1. Open last year's list and choose **New list from this one** (in the list's **⋯** menu). The new list gets next year's name, the same recipients, and no sent marks.
2. Add new people, or fetch your Google contact labels again. People you combined into one household label or removed as duplicates are not added back.
3. If the list shows a household or duplicate suggestion, choose **Review**: people at the same address can share one label.
4. Print. Afterwards the app offers to mark the printed recipients as sent; **show only these** next to the unsent count shows who is still missing.
5. Save a **Backup** (at the bottom of the page) so next year's list survives a cleared browser or a new computer.

## Setting up the Google connection

The app needs an OAuth client ID. It's free, and you only do this once. If you deploy the app for others with `GOOGLE_CLIENT_ID` set (see below), they don't need to do anything.

All of this is at <https://console.cloud.google.com/>. Google renames menus now and then, so the wording may differ slightly.

1. **Create a project.** Use the project picker at the top → **New project**, give it a name (e.g. "Address labels"), then **Create**, and make sure the new project is selected.
2. **Enable the People API.** Go to **APIs & Services → Library**, search for **People API**, open **Google People API** and click **Enable**. (The old "Contacts API" was shut down; People API replaced it. Its "Google Enterprise API" label does not mean it is paid.)
3. **Start the Google Auth Platform.** Go to **APIs & Services → OAuth consent screen**, or search for "Google Auth Platform". Click **Get started** and fill in the wizard:
   - **App information:** app name (e.g. "Address labels") and your email as the user support email → **Next**
   - **Audience:** **External** → **Next**
   - **Contact information:** your email → **Next**
   - **Finish:** accept the user data policy → **Continue** → **Create**
4. **Create the client.** In Google Auth Platform → **Clients** → **Create client**:
   - **Application type:** Web application
   - **Name:** anything, e.g. "Address labels web"
   - **Authorized JavaScript origins → Add URI**, once for each address the app is opened from. Give only the scheme and host, with no path or trailing slash:
     - `https://<user>.github.io` (GitHub Pages)
     - `http://localhost:5173` (local development)
   - **Authorized redirect URIs:** leave empty
   - **Create**, then copy the **Client ID** (`…apps.googleusercontent.com`). No client secret is needed.
5. **Allow reading contacts.** Go to **Data Access** → **Add or remove scopes**. Find `.../auth/contacts.readonly` (Google People API, "See and download your contacts"), or paste `https://www.googleapis.com/auth/contacts.readonly` under **Manually add scopes** → **Add to table**. Tick it, click **Update**, then **Save**.
6. **Add test users.** Go to **Audience** → **Test users** → **Add users**, enter the Google account(s) whose contacts will be read (yours too), then **Save**. Leave the **Publishing status** as **Testing**. Personal use needs no verification from Google, and up to 100 test users are allowed.
7. **Use the client ID.** Paste it into the app (step 1, _Google Contacts_). It is stored only in that browser.
   - Alternatively, build it into the app with the environment variable `VITE_GOOGLE_CLIENT_ID` (see `.env.example`), or on GitHub Pages with the repository variable `GOOGLE_CLIENT_ID`. Users then see only the sign-in button.

Changes to origins can take a few minutes to take effect. An `origin_mismatch` error means the address in the browser is not in the client's authorized JavaScript origins.

> The client ID is **not** a secret; it is always visible in the browser. A client secret is neither needed nor used.
>
> On sign-in Google shows a warning that the app is unverified. That is expected for an app in Testing status: choose "Continue". The access token stays in memory only and expires after about an hour, after which the app asks you to sign in again.

### Opening sign-in to everyone (publishing)

In **Testing** status only the listed test users can sign in. To let anyone sign in, fill in **Google Auth Platform → Branding** and publish the app. The values for this deployment are below; for a fork, use your own `<user>.github.io/<repo>`.

| Field                     | Value                                                                                |
| ------------------------- | ------------------------------------------------------------------------------------ |
| App name                  | Address labels                                                                       |
| User support email        | your email                                                                           |
| App logo                  | [`public/logo-120.png`](public/logo-120.png) (120 × 120 px)                          |
| Application home page     | `https://jupe.github.io/address-labels/`                                             |
| Privacy policy link       | `https://jupe.github.io/address-labels/privacy.html` ([source](public/privacy.html)) |
| Terms of service link     | `https://jupe.github.io/address-labels/terms.html` ([source](public/terms.html))     |
| Authorized domains        | `jupe.github.io`                                                                     |
| Developer contact address | your email                                                                           |

Google requires the home page, privacy policy and terms to be on the same **authorized domain you have verified** (in [Google Search Console](https://search.google.com/search-console)), so they are served from GitHub Pages rather than github.com. Because `contacts.readonly` is a sensitive scope, publishing also needs Google's app verification. Until then the app works for test users, and showing the logo and name on the consent screen needs brand verification.

## Development

Requires Node.js 22.22, 24.15 or 26+.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (Vitest)
npm run build      # → dist/index.html (single file, everything inlined)
```

### Structure

```
src/
  core/        # pure logic, tested
    address.ts   # address model and country-aware formatting
    layout.ts    # label sheet geometry and validation
    presets.ts   # built-in label sheets
    plan.ts      # placing addresses and text on labels (shared by PDF and preview)
    pdf.ts       # jsPDF rendering, fonts, calibration page
    countries.ts # country names in many languages, zones
    importer.ts  # column matching, pasted text
    spreadsheet.ts # .xlsx / .ods / CSV readers
    stamps.ts    # stamp counter
    lists.ts     # named lists and "sent" tracking
    households.ts # households and duplicates
    vcard.ts     # vCard (.vcf) import
    picked.ts    # phone contact picker
    sort.ts      # list and print order
    csv.ts       # CSV parse/export
    storage.ts   # localStorage
  i18n/        # fi / en / de / pt dictionaries (en is the reference)
  google/      # Google Identity Services + People API
  ui/          # Preact components
```

### Adding a language

Copy `src/i18n/en.ts` to a new file, translate it, and register it in `src/i18n/index.ts` (`LANGUAGES`, `DICTIONARIES`). The compiler and `npm test` check that no key or placeholder is missing.

### Adding a label sheet

Add an entry to `src/core/presets.ts`. All measurements are in millimetres. If the sheet's grid is centred on the page (true of nearly all commercial sheets), leave out `marginLeft`/`marginTop`. `npm test` checks that every sheet fits on its page.

## Publishing on GitHub Pages

The repository includes `.github/workflows/pages.yml`:

1. Push the repository to GitHub.
2. **Settings → Pages → Source: GitHub Actions**.
3. (Optional) **Settings → Secrets and variables → Actions → Variables** → `GOOGLE_CLIENT_ID`.
4. Every push to `main` runs the tests, builds and publishes. The address is `https://<user>.github.io/<repo>/` (for this repository <https://jupe.github.io/address-labels/>). Add its origin (`https://<user>.github.io`) to the OAuth client's allowed origins.

## Limitations

- A browser cannot print without the print dialog. The **100 %** setting matters: a scaled print misses the labels.
- Safari cannot print a PDF from a hidden frame, so the PDF opens in a new tab for printing.
- Postage zones and prices differ between postal operators; the stamp counter uses a common Europe / rest-of-world split that you should check against your operator.
- Old binary Excel `.xls` files are not supported; save them as `.xlsx` or CSV.
- The standard fonts (Helvetica, Times, Courier) print Finnish, Swedish and other Western European letters correctly; rarer characters are converted to their nearest equivalent (ł → l, ő → o). Load your own TrueType font if you need other scripts. OpenType/CFF (`.otf`) and web fonts (`.woff`) cannot be embedded.

## Contributing

New label sheets, translations, bug reports and code are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md). Please report security or privacy problems privately, as described in [SECURITY.md](SECURITY.md).

## Privacy and terms

See the [privacy policy](https://jupe.github.io/address-labels/privacy.html) and [terms of service](https://jupe.github.io/address-labels/terms.html).

## License

[MIT](LICENSE) © 2026 Jussi Vatjus-Anttila
