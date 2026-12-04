/** CSV import/export. Accepts our own format, Finnish/English headers and
 * Google Contacts' "Export → Google CSV" format. */
import { emptyAddress, newId, type Address } from "./address";

export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const firstLine = src.split(/\r?\n/, 1)[0] ?? "";
  const count = (ch: string) => firstLine.split(ch).length - 1;
  const delim = [";", ",", "\t"].reduce((best, ch) => (count(ch) > count(best) ? ch : best), ",");

  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delim) {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim()));
}

type Field = keyof Pick<Address, "name" | "street" | "extended" | "poBox" | "postalCode" | "city" | "region" | "country" | "countryCode">;

const HEADER_ALIASES: Record<Field, string[]> = {
  name: ["name", "nimi", "vastaanottaja", "recipient"],
  street: ["street", "katuosoite", "osoite", "address", "lähiosoite", "street address", "address 1 - street"],
  extended: ["extended", "lisärivi", "lisäosoite", "address 2", "address 1 - extended address"],
  poBox: ["pobox", "po box", "po_box", "postilokero", "address 1 - po box"],
  postalCode: ["postalcode", "postal_code", "postal code", "postinumero", "zip", "postcode", "address 1 - postal code"],
  city: ["city", "kaupunki", "postitoimipaikka", "toimipaikka", "address 1 - city"],
  region: ["region", "state", "alue", "lääni", "address 1 - region"],
  country: ["country", "maa", "address 1 - country"],
  countryCode: ["countrycode", "country_code", "country code", "maakoodi"],
};

const norm = (h: string) => h.trim().toLowerCase();

export interface CsvImportResult {
  addresses: Address[];
  skipped: number;
  unknownFormat: boolean;
}

export function importCsv(text: string): CsvImportResult {
  const rows = parseCsv(text);
  if (rows.length < 2) return { addresses: [], skipped: 0, unknownFormat: rows.length === 0 };
  const headers = rows[0].map(norm);
  const col = (f: Field) => headers.findIndex((h) => HEADER_ALIASES[f].includes(h));
  const idx = Object.fromEntries((Object.keys(HEADER_ALIASES) as Field[]).map((f) => [f, col(f)])) as Record<Field, number>;

  // Google Contacts CSV splits the name.
  const first = headers.findIndex((h) => h === "first name" || h === "given name" || h === "etunimi");
  const middle = headers.findIndex((h) => h === "middle name" || h === "additional name");
  const last = headers.findIndex((h) => h === "last name" || h === "family name" || h === "sukunimi");
  const formatted = headers.findIndex((h) => h === "address 1 - formatted");

  if (Object.values(idx).every((i) => i < 0) && first < 0) return { addresses: [], skipped: rows.length - 1, unknownFormat: true };

  const addresses: Address[] = [];
  let skipped = 0;
  for (const r of rows.slice(1)) {
    const get = (i: number) => (i >= 0 ? (r[i] ?? "").trim() : "");
    let name = get(idx.name);
    if (!name) name = [get(first), get(middle), get(last)].filter(Boolean).join(" ");
    const a = emptyAddress({
      id: newId("csv"),
      source: "csv",
      name,
      street: get(idx.street),
      extended: get(idx.extended),
      poBox: get(idx.poBox),
      postalCode: get(idx.postalCode),
      city: get(idx.city),
      region: get(idx.region),
      country: get(idx.country),
      countryCode: get(idx.countryCode),
    });
    if (!a.street && !a.postalCode && !a.city && formatted >= 0 && get(formatted)) {
      a.lines = [name, ...get(formatted).split(/\r?\n/)].filter((l) => l.trim());
    }
    if (!a.name && !a.street && !a.city && !a.lines) skipped++;
    else addresses.push(a);
  }
  return { addresses, skipped, unknownFormat: false };
}

const EXPORT_HEADERS: [Field | "lines", string][] = [
  ["name", "nimi"],
  ["street", "katuosoite"],
  ["extended", "lisärivi"],
  ["poBox", "postilokero"],
  ["postalCode", "postinumero"],
  ["city", "postitoimipaikka"],
  ["region", "alue"],
  ["country", "maa"],
  ["countryCode", "maakoodi"],
];

function quote(v: string, delim: string): string {
  return /["\r\n]/.test(v) || v.includes(delim) ? `"${v.replace(/"/g, '""')}"` : v;
}

/** Semicolon-separated with BOM, so Excel (fi-FI) opens it correctly. */
export function exportCsv(addresses: Address[], delim = ";"): string {
  const lines = [EXPORT_HEADERS.map(([, h]) => h).join(delim)];
  for (const a of addresses) lines.push(EXPORT_HEADERS.map(([k]) => quote(String(a[k as Field] ?? ""), delim)).join(delim));
  return "﻿" + lines.join("\r\n") + "\r\n";
}
