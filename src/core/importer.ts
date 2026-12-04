/**
 * Turning tables (CSV, spreadsheets, pasted cells) and pasted free text into
 * addresses. Columns are matched to fields by header names in several
 * languages; the UI lets the user correct the mapping.
 */
import { emptyAddress, newId, type Address } from "./address";
import { countryFromText, FIVE_DIGIT_POSTCODE } from "./countries";
import { parseCsv } from "./csv";

export const COLUMN_FIELDS = [
  "ignore",
  "name",
  "firstName",
  "lastName",
  "company",
  "street",
  "street2",
  "poBox",
  "postalCode",
  "city",
  "postalCity",
  "region",
  "country",
  "fullAddress",
] as const;
export type ColumnField = (typeof COLUMN_FIELDS)[number];

const norm = (h: string) =>
  h
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Header aliases (normalized) – Finnish, English, German, Portuguese, Swedish + Google/Outlook exports. */
const ALIASES: Record<Exclude<ColumnField, "ignore">, string[]> = {
  name: [
    "name",
    "full name",
    "display name",
    "recipient",
    "nimi",
    "koko nimi",
    "vastaanottaja",
    "nimet",
    "empfanger",
    "vollstandiger name",
    "nome",
    "nome completo",
    "destinatario",
    "namn",
  ],
  firstName: [
    "first name",
    "given name",
    "firstname",
    "etunimi",
    "etunimet",
    "vorname",
    "primeiro nome",
    "nome proprio",
    "fornamn",
    "middle name",
    "additional name",
    "toinen nimi",
  ],
  lastName: [
    "last name",
    "family name",
    "surname",
    "lastname",
    "sukunimi",
    "nachname",
    "familienname",
    "apelido",
    "sobrenome",
    "ultimo nome",
    "efternamn",
  ],
  company: [
    "company",
    "organization",
    "organisation",
    "organization name",
    "organization 1 name",
    "yritys",
    "organisaatio",
    "firma",
    "unternehmen",
    "empresa",
    "foretag",
  ],
  street: [
    "street",
    "street address",
    "address",
    "address 1",
    "address line 1",
    "address 1 street",
    "home street",
    "katuosoite",
    "osoite",
    "lahiosoite",
    "katu",
    "strasse",
    "strasse und hausnummer",
    "anschrift",
    "adresse",
    "rua",
    "morada",
    "endereco",
    "logradouro",
    "gatuadress",
    "adress",
  ],
  street2: [
    "street2",
    "address 2",
    "address line 2",
    "extended",
    "extended address",
    "address 1 extended address",
    "home street 2",
    "lisarivi",
    "lisaosoite",
    "c o",
    "adresszusatz",
    "zusatz",
    "complemento",
    "morada 2",
    "endereco 2",
    "c o adress",
    "lisarivi c o",
    "address line 2 c o",
    "adresszusatz c o",
    "morada linha 2 a c",
  ],
  poBox: ["po box", "pobox", "post office box", "address 1 po box", "postilokero", "pl", "postfach", "apartado", "caixa postal", "box"],
  postalCode: [
    "postal code",
    "postalcode",
    "postcode",
    "post code",
    "zip",
    "zip code",
    "zipcode",
    "address 1 postal code",
    "home postal code",
    "postinumero",
    "postinro",
    "plz",
    "postleitzahl",
    "codigo postal",
    "cod postal",
    "cep",
    "postnummer",
  ],
  city: [
    "city",
    "town",
    "locality",
    "address 1 city",
    "home city",
    "kaupunki",
    "postitoimipaikka",
    "toimipaikka",
    "paikkakunta",
    "kunta",
    "ort",
    "stadt",
    "wohnort",
    "cidade",
    "localidade",
    "municipio",
    "ort stad",
    "postort",
    "stad",
  ],
  postalCity: [
    "postal city",
    "zip city",
    "postinumero ja toimipaikka",
    "postinumero ja postitoimipaikka",
    "plz ort",
    "plz und ort",
    "codigo postal e localidade",
    "postnummer och ort",
  ],
  region: [
    "region",
    "state",
    "province",
    "county",
    "address 1 region",
    "home state",
    "alue",
    "maakunta",
    "osavaltio",
    "bundesland",
    "estado",
    "distrito",
    "regiao",
    "provincia",
    "lan",
    "osavaltio alue",
    "state region",
    "bundesland region",
    "estado regiao",
  ],
  country: [
    "country",
    "country region",
    "country code",
    "address 1 country",
    "home country region",
    "maa",
    "valtio",
    "maakoodi",
    "land",
    "staat",
    "pais",
    "codigo pais",
  ],
  fullAddress: [
    "formatted address",
    "address 1 formatted",
    "full address",
    "kokonainen osoite",
    "koko osoite",
    "osoite kokonaan",
    "vollstandige adresse",
    "endereco completo",
    "morada completa",
    "fullstandig adress",
  ],
};

const LOOKUP = new Map<string, ColumnField>();
for (const [field, names] of Object.entries(ALIASES)) for (const n of names) if (!LOOKUP.has(n)) LOOKUP.set(n, field as ColumnField);

export function guessField(header: string): ColumnField {
  const h = norm(header);
  if (!h) return "ignore";
  if (LOOKUP.has(h)) return LOOKUP.get(h)!;
  // "<country> ISO" in any language (our own CSV export).
  if (h === "iso" || h.endsWith(" iso")) return "country";
  // Outlook/Google "Address 2 - …" columns belong to a second address: ignore.
  if (/^address [2-9]/.test(h)) return "ignore";
  return "ignore";
}

export interface Mapping {
  hasHeader: boolean;
  fields: ColumnField[];
}

/** Guess whether row 0 is a header and which field each column holds. */
export function guessMapping(rows: string[][]): Mapping {
  const width = Math.max(0, ...rows.slice(0, 50).map((r) => r.length));
  const header = rows[0] ?? [];
  const guessed = Array.from({ length: width }, (_, i) => guessField(header[i] ?? ""));
  const recognised = guessed.filter((f) => f !== "ignore").length;
  if (recognised >= 1 && recognised >= Math.min(2, width)) return { hasHeader: true, fields: dedupeName(guessed) };

  // No header: guess from content (postal code + city, country names …).
  const sample = rows.slice(0, 30);
  const fields: ColumnField[] = Array.from({ length: width }, () => "ignore");
  const col = (i: number) => sample.map((r) => (r[i] ?? "").trim()).filter(Boolean);
  const share = (vals: string[], re: RegExp | ((v: string) => boolean)) =>
    vals.length ? vals.filter((v) => (typeof re === "function" ? re(v) : re.test(v))).length / vals.length : 0;
  for (let i = 0; i < width; i++) {
    const vals = col(i);
    if (share(vals, /^(\d{4,5}|\d{3} \d{2}|\d{4}-\d{3}|\d{5}-\d{3})$/) > 0.7) fields[i] = "postalCode";
    else if (share(vals, /^(\d{4,5}|\d{3} \d{2}|\d{4}-\d{3}) \S/) > 0.7) fields[i] = "postalCity";
    else if (share(vals, (v) => !!countryFromText(v)) > 0.7) fields[i] = "country";
    else if (share(vals, /\d/) > 0.6 && !fields.includes("street")) fields[i] = "street";
  }
  const textCols = fields.map((f, i) => (f === "ignore" && col(i).length ? i : -1)).filter((i) => i >= 0);
  if (textCols.length) fields[textCols[0]] = "name";
  const pc = fields.indexOf("postalCode");
  if (pc >= 0 && pc + 1 < width && fields[pc + 1] === "ignore") fields[pc + 1] = "city";
  return { hasHeader: false, fields };
}

function dedupeName(fields: ColumnField[]): ColumnField[] {
  // A "Name" column plus first/last name columns: prefer the full name.
  if (fields.includes("name")) return fields.map((f) => (f === "firstName" || f === "lastName" ? "ignore" : f));
  return fields;
}

function padPostcode(code: string, country: string): string {
  return /^\d{1,4}$/.test(code) && FIVE_DIGIT_POSTCODE.has(country) ? code.padStart(5, "0") : code;
}

const POSTAL_CITY = /^((?:[A-Z]{1,2}-)?\d{3,5}(?:[- ]\d{2,3})?)\s+(.+)$/;

export interface ImportResult {
  addresses: Address[];
  skipped: number;
}

export function rowsToAddresses(rows: string[][], mapping: Mapping, homeCountry: string, source = "import"): ImportResult {
  const body = mapping.hasHeader ? rows.slice(1) : rows;
  const addresses: Address[] = [];
  let skipped = 0;
  for (const row of body) {
    const values: Partial<Record<ColumnField, string[]>> = {};
    mapping.fields.forEach((f, i) => {
      const v = (row[i] ?? "").trim();
      if (f !== "ignore" && v) (values[f] ??= []).push(v);
    });
    const get = (f: ColumnField, sep = " ") => (values[f] ?? []).join(sep);

    const person = get("name") || [get("firstName"), get("lastName")].filter(Boolean).join(" ");
    const company = get("company");
    const a = emptyAddress({
      id: newId(source),
      source,
      street: get("street", "\n"),
      extended: get("street2", "\n"),
      poBox: get("poBox"),
      region: get("region"),
    });
    a.name = person || company;
    // Person at a company: company goes on the line after the name.
    if (person && company && person !== company) a.street = [company, a.street].filter(Boolean).join("\n");

    const country = get("country");
    a.countryCode = countryFromText(country);
    a.country = a.countryCode && /^[A-Za-z]{2}$/.test(country) ? "" : country;
    if (a.countryCode === homeCountry.toUpperCase()) a.country = "";

    let postal = get("postalCode");
    let city = get("city");
    const pcCity = get("postalCity");
    if (pcCity) {
      const m = POSTAL_CITY.exec(pcCity);
      if (m) {
        postal ||= m[1];
        city ||= m[2];
      } else city ||= pcCity;
    }
    a.postalCode = padPostcode(postal, a.countryCode || homeCountry.toUpperCase());
    a.city = city;

    const full = get("fullAddress", "\n");
    if (!a.street && !a.postalCode && !a.city && full) a.lines = [a.name, ...full.split(/\r?\n/)].map((l) => l.trim()).filter(Boolean);

    if (!a.name && !a.street && !a.city && !a.lines) skipped++;
    else addresses.push(a);
  }
  return { addresses, skipped };
}

// ---- pasted text --------------------------------------------------------

export type PasteResult = { kind: "table"; rows: string[][] } | { kind: "blocks"; addresses: Address[] } | { kind: "empty" };

/**
 * Pasted cells from Excel/Sheets/Numbers arrive tab-separated → table.
 * Otherwise addresses are blocks of lines separated by empty lines.
 */
export function parsePaste(text: string, homeCountry: string): PasteResult {
  const t = text.replace(/\r\n?/g, "\n").trim();
  if (!t) return { kind: "empty" };
  const lines = t.split("\n");
  const tabbed = lines.filter((l) => l.includes("\t")).length;
  if (tabbed >= Math.max(1, lines.length * 0.6)) return { kind: "table", rows: parseCsv(t) };
  const semis = lines.filter((l) => (l.match(/;/g) ?? []).length >= 2).length;
  if (semis >= Math.max(2, lines.length * 0.8)) return { kind: "table", rows: parseCsv(t) };
  return { kind: "blocks", addresses: parseBlocks(t, homeCountry) };
}

export function parseBlocks(text: string, homeCountry: string): Address[] {
  return text
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((b) =>
      b
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean),
    )
    .filter((b) => b.length)
    .map((lines) => blockToAddress(lines, homeCountry));
}

/** Best-effort structure for "Name / street… / 00100 City / [Country]". */
export function blockToAddress(lines: string[], homeCountry: string): Address {
  const a = emptyAddress({ id: newId("paste"), source: "paste" });
  const rest = [...lines];
  if (rest.length > 1) {
    const code = countryFromText(rest[rest.length - 1]);
    if (code) {
      const c = rest.pop()!;
      a.countryCode = code;
      a.country = code === homeCountry.toUpperCase() ? "" : c;
    }
  }
  let localityIdx = -1;
  for (let i = rest.length - 1; i >= 1; i--) {
    if (POSTAL_CITY.test(rest[i])) {
      localityIdx = i;
      break;
    }
  }
  if (localityIdx < 0 || rest.length < 2) {
    // Unknown structure – keep the lines exactly as pasted.
    a.name = lines[0];
    a.lines = lines;
    return a;
  }
  const m = POSTAL_CITY.exec(rest[localityIdx])!;
  a.name = rest[0];
  a.street = rest.slice(1, localityIdx).join("\n");
  a.postalCode = m[1];
  a.city = m[2];
  const after = rest.slice(localityIdx + 1);
  if (after.length) a.extended = after.join("\n");
  return a;
}
