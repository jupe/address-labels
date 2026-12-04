# Osoitetarrat (postaddrprinter)

A web app that runs entirely in the browser. It fetches postal addresses from a **Google Contacts label** and lays them out on an **A4 label sheet**, ready to print and stick on postcards.

- **No backend.** The whole app is one `index.html` that works on GitHub Pages, any static host, or opened straight from your own disk.
- Addresses travel only between your browser and Google. Settings and your own label sheets are kept in the browser (`localStorage`).

## Features

- **Google sign-in** (read-only, `contacts.readonly`). Pick one or more contact labels; the same person appears only once.
- **Recipients:** tick or untick people, edit an address for this print only, add addresses by hand, import and export CSV (including Google Contacts' own CSV export, so you can work without signing in).
- **Label sheets:** 20 ready-made sheets (Avery L71xx, Avery Zweckform 34xx/36xx, US Letter 5160/5163, 70 × 36 mm X2125X). Search by product code, compatible code or size.
- **Custom sheets:** an editor for columns, rows, label size, gaps, margins and inner margin. Sheets can be exported and imported as JSON.
- **Live preview** in true millimetres. Click a label to mark it as already used; addresses move on to the next free labels. Partly used sheets work too ("skip from start").
- **Text sizing:** the largest font that fits is chosen automatically, down to a minimum; anything that still doesn't fit is shortened with "…" and shown in red in the preview.
- **Address formatting** follows Posti's rules ("00100 HELSINKI"); foreign addresses get the country in capitals.
- **Printing:** the browser print dialog, or a PDF download. A calibration page and X/Y offsets let you correct printer alignment.

## Usage

1. Open the app (GitHub Pages or `dist/index.html`).
2. **Step 1:** enter your OAuth client ID once (see below), sign in and choose a label, then select **Hae osoitteet** (fetch addresses).
3. **Step 2:** check the recipients.
4. **Step 3:** choose a label sheet.
5. The first time, print the **calibration page** on plain paper, hold it against a label sheet up to the light, and correct with **Siirto X/Y** (offset X/Y) if needed.
6. **Print.** In the print dialog, choose **100 % / Actual size**, not "Fit to page".

## Setting up the Google connection

The app needs your own OAuth client ID. It's free and you only do this once:

1. Go to <https://console.cloud.google.com/> → create a project (e.g. "Osoitetarrat").
2. **APIs & Services → Library** → search for **Google People API** → **Enable**.
3. **APIs & Services → OAuth consent screen** (Google Auth Platform):
   - User type: **External**, app name e.g. "Osoitetarrat", your own email address as the contact.
   - Scopes: add `.../auth/contacts.readonly`.
   - **Test users:** add the Google account(s) whose contacts you will read.
   - Leave the app in **Testing** status. Personal use needs no verification from Google.
4. **APIs & Services → Credentials → Create credentials → OAuth client ID**
   - Type: **Web application**
   - **Authorized JavaScript origins:** the address(es) the app is opened from, for example
     - `https://<user>.github.io` (GitHub Pages)
     - `http://localhost:5173` (local development)
   - No redirect URI is needed.
5. Copy the **Client ID** (`…apps.googleusercontent.com`) and paste it into the app (step 1). It is stored only in that browser.
   - Alternatively, build it into the app with the environment variable `VITE_GOOGLE_CLIENT_ID` (see `.env.example`), or on GitHub Pages with the repository variable `GOOGLE_CLIENT_ID`.

> The client ID is **not** a secret; it is always visible in the browser. A client secret is neither needed nor used.
>
> On sign-in Google shows a warning that the app is unverified. That is expected for an app in Testing status: choose "Continue". The access token stays in memory only and expires after about an hour, after which the app asks you to sign in again.

## Development

Requires Node.js 20+.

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
    pdf.ts       # jsPDF rendering, calibration page
    csv.ts       # CSV import/export
    storage.ts   # localStorage
  google/      # Google Identity Services + People API
  ui/          # Preact components
```

### Adding a label sheet

Add an entry to `src/core/presets.ts`. All measurements are in millimetres. If the sheet's grid is centred on the page (true of nearly all commercial sheets), leave out `marginLeft`/`marginTop`. `npm test` checks that every sheet fits on its page.

## Publishing on GitHub Pages

The repository includes `.github/workflows/pages.yml`:

1. Push the repository to GitHub.
2. **Settings → Pages → Source: GitHub Actions**.
3. (Optional) **Settings → Secrets and variables → Actions → Variables** → `GOOGLE_CLIENT_ID`.
4. Every push to `main` runs the tests, builds and publishes. The address is `https://<user>.github.io/<repo>/`. Add its origin (`https://<user>.github.io`) to the OAuth client's allowed origins.

## Limitations

- A browser cannot print without the print dialog. The **100 %** setting matters: a scaled print misses the labels.
- Safari cannot print a PDF from a hidden frame, so the PDF opens in a new tab for printing.
- The PDF uses the standard Helvetica font. Finnish, Swedish and Western European letters print correctly; rarer characters are converted to their nearest equivalent (ł → l, ő → o).
