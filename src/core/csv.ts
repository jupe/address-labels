/** CSV parsing and export. Column matching lives in importer.ts. */
import type { Address } from "./address";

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

const EXPORT_FIELDS: Field[] = ["name", "street", "extended", "poBox", "postalCode", "city", "region", "country", "countryCode"];
const DEFAULT_HEADERS: Record<Field, string> = {
  name: "Name",
  street: "Street",
  extended: "Address 2",
  poBox: "PO Box",
  postalCode: "Postal code",
  city: "City",
  region: "Region",
  country: "Country",
  countryCode: "Country code",
};

function quote(v: string, delim: string): string {
  return /["\r\n]/.test(v) || v.includes(delim) ? `"${v.replace(/"/g, '""')}"` : v;
}

/**
 * Semicolon-separated with BOM, so Excel opens it correctly in Finnish,
 * German and Portuguese locales. Hand-written lines are exported in the
 * street column so nothing is lost.
 */
export function exportCsv(addresses: Address[], headers: Partial<Record<Field, string>> = {}, delim = ";"): string {
  const h = { ...DEFAULT_HEADERS, ...headers };
  const out = [EXPORT_FIELDS.map((f) => quote(h[f], delim)).join(delim)];
  for (const a of addresses) {
    const row = { ...a };
    if (a.lines?.length) {
      row.name = a.lines[0];
      row.street = a.lines.slice(1).join("\n");
      row.extended = row.poBox = row.postalCode = row.city = row.region = row.country = row.countryCode = "";
    }
    out.push(EXPORT_FIELDS.map((f) => quote(String(row[f] ?? ""), delim)).join(delim));
  }
  return "\uFEFF" + out.join("\r\n") + "\r\n";
}
