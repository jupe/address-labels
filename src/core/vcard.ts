/**
 * vCard (.vcf) import: contact lists exported from the iPhone and Mac
 * Contacts apps, iCloud, Google Contacts, Outlook, Android and others.
 * Versions 2.1, 3.0 and 4.0, including Apple's labelled address groups
 * (item1.ADR + item1.X-ABLabel) and quoted-printable values of old exports.
 */
import { emptyAddress, newId, type Address, type AltAddress, type PostalFields } from "./address";
import { countryFromText } from "./countries";

export type AddressKind = "home" | "work" | "other";

export interface VcardResult {
  addresses: Address[];
  /** Display names of contacts that have no postal address. */
  withoutAddress: string[];
}

interface Prop {
  group: string;
  name: string;
  params: Map<string, string[]>;
  value: string;
}

export const looksLikeVcard = (text: string) => /^\s*BEGIN:VCARD/im.test(text);

/** Physical lines → logical lines (RFC 6350 folding, quoted-printable soft breaks). */
function logicalLines(text: string): string[] {
  const raw = text.replace(/\r\n?/g, "\n").split("\n");
  const out: string[] = [];
  for (const line of raw) {
    const prev = out.length - 1;
    if (prev >= 0 && /^[ \t]/.test(line) && !/ENCODING=QUOTED-PRINTABLE/i.test(out[prev])) out[prev] += line.slice(1);
    else if (prev >= 0 && /ENCODING=QUOTED-PRINTABLE|;QUOTED-PRINTABLE/i.test(out[prev]) && out[prev].endsWith("="))
      out[prev] = out[prev].slice(0, -1) + line;
    else out.push(line);
  }
  return out.filter((l) => l.trim());
}

/** Index of the ':' that ends the property name and parameters (not one inside a quoted parameter). */
function valueStart(line: string): number {
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '"') quoted = !quoted;
    else if (line[i] === ":" && !quoted) return i;
  }
  return -1;
}

function parseLine(line: string): Prop | null {
  const colon = valueStart(line);
  if (colon < 0) return null;
  const [head, ...paramParts] = line.slice(0, colon).split(";");
  const dot = head.lastIndexOf(".");
  const params = new Map<string, string[]>();
  for (const p of paramParts) {
    const eq = p.indexOf("=");
    // vCard 2.1 allows bare parameters: ADR;HOME;PREF:…
    const key = (eq < 0 ? "TYPE" : p.slice(0, eq)).trim().toUpperCase();
    const vals = (eq < 0 ? p : p.slice(eq + 1)).replace(/"/g, "").split(",");
    if (eq < 0 && /^(QUOTED-PRINTABLE|BASE64|B)$/i.test(p.trim())) params.set("ENCODING", [p.trim()]);
    else params.set(key, [...(params.get(key) ?? []), ...vals.map((v) => v.trim()).filter(Boolean)]);
  }
  return {
    group: dot < 0 ? "" : head.slice(0, dot).toLowerCase(),
    name: head.slice(dot + 1).toUpperCase(),
    params,
    value: line.slice(colon + 1),
  };
}

function decodeQuotedPrintable(value: string, charset: string): string {
  const bytes: number[] = [];
  for (let i = 0; i < value.length; i++) {
    const hex = value.slice(i + 1, i + 3);
    if (value[i] === "=" && /^[0-9A-F]{2}$/i.test(hex)) {
      bytes.push(parseInt(hex, 16));
      i += 2;
    } else bytes.push(value.charCodeAt(i) & 0xff);
  }
  try {
    return new TextDecoder(charset || "utf-8").decode(new Uint8Array(bytes));
  } catch {
    return new TextDecoder("utf-8").decode(new Uint8Array(bytes));
  }
}

/** The property value split at unescaped ';' (structured values), each part unescaped. */
function parts(p: Prop): string[] {
  const enc = (p.params.get("ENCODING")?.[0] ?? "").toUpperCase();
  const value = enc === "QUOTED-PRINTABLE" ? decodeQuotedPrintable(p.value, p.params.get("CHARSET")?.[0] ?? "") : p.value;
  const out: string[] = [];
  let cur = "";
  for (let i = 0; i < value.length; i++) {
    const c = value[i];
    if (c === "\\" && i + 1 < value.length) {
      const n = value[++i];
      cur += n === "n" || n === "N" ? "\n" : n;
    } else if (c === ";") {
      out.push(cur);
      cur = "";
    } else cur += c;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

const text = (p: Prop | undefined) => (p ? parts(p).join(" ").trim() : "");
const types = (p: Prop) => (p.params.get("TYPE") ?? []).map((t) => t.toLowerCase());
const isPref = (p: Prop) => types(p).includes("pref") || p.params.has("PREF");

/** Apple writes its standard labels as _$!<Home>!$_; anything else is the user's own label. */
function appleLabel(raw: string): string | AddressKind {
  const m = /^_\$!<(.*)>!\$_$/.exec(raw);
  if (!m) return raw;
  const k = m[1].toLowerCase();
  return k === "home" || k === "work" ? k : "other";
}

function kindOf(p: Prop): AddressKind {
  const t = types(p);
  return t.includes("home") ? "home" : t.includes("work") ? "work" : "other";
}

function toFields(adr: string[], name: string): PostalFields {
  const [poBox = "", extended = "", street = "", city = "", region = "", postalCode = "", country = ""] = adr;
  const f: PostalFields = { street, extended, poBox, postalCode, city, region, country, countryCode: countryFromText(country) };
  // Only a free-text address (all in the street field, no postal code or city): print it as lines.
  if (!postalCode && !city && !poBox && street.includes("\n")) {
    f.lines = [name, ...street.split("\n"), extended, country].map((l) => l.trim()).filter(Boolean);
  }
  return f;
}

function cardToAddress(props: Prop[], typeLabel: (k: AddressKind) => string): { address: Address | null; name: string } {
  const get = (n: string) => props.find((p) => p.name === n);
  const n = get("N") ? parts(get("N")!) : [];
  const fromN = [n[3], n[1], n[2], n[0], n[4]].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
  const org = get("ORG") ? (parts(get("ORG")!).filter(Boolean)[0] ?? "") : "";
  const name = text(get("FN")) || fromN || org;
  const labels = new Map(props.filter((p) => p.name === "X-ABLABEL" && p.group).map((p) => [p.group, appleLabel(text(p))]));

  const adrs = props
    .filter((p) => p.name === "ADR")
    .map((p) => ({ p, comps: parts(p) }))
    .filter(({ comps }) => comps.some((c) => c.trim()));
  if (!adrs.length) return { address: null, name };

  const chosen = adrs.find(({ p }) => isPref(p)) ?? adrs.find(({ p }) => kindOf(p) === "home") ?? adrs[0];
  const labelOf = (p: Prop, i: number) => {
    const own = p.group ? labels.get(p.group) : undefined;
    const kind = own === "home" || own === "work" || own === "other" ? own : own ? null : kindOf(p);
    return kind ? typeLabel(kind) : own || `#${i + 1}`;
  };
  const uid = text(get("UID"));
  const address = emptyAddress({
    // Without a UID, the same name and address get the same id, so importing again adds no duplicates.
    id: `vcard-${uid || hash([name, ...chosen.comps].join("|"))}`,
    source: "file",
    name,
    ...toFields(chosen.comps, name),
  });
  if (!address.lines?.length) delete address.lines;
  if (adrs.length > 1) {
    address.alternatives = adrs.map(({ p, comps }, i): AltAddress => ({ label: labelOf(p, i), fields: toFields(comps, name) }));
    address.altIndex = adrs.indexOf(chosen);
  }
  return { address, name };
}

/** Short stable hash (FNV-1a) for ids. */
function hash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}

const DEFAULT_LABELS: Record<AddressKind, string> = { home: "Home", work: "Work", other: "Other" };

export function parseVcards(input: string, typeLabel: (k: AddressKind) => string = (k) => DEFAULT_LABELS[k]): VcardResult {
  const addresses: Address[] = [];
  const withoutAddress: string[] = [];
  let card: Prop[] | null = null;
  for (const line of logicalLines(input)) {
    const p = parseLine(line);
    if (!p) continue;
    if (p.name === "BEGIN" && p.value.trim().toUpperCase() === "VCARD") card = [];
    else if (p.name === "END" && p.value.trim().toUpperCase() === "VCARD" && card) {
      const { address, name } = cardToAddress(card, typeLabel);
      if (address) addresses.push(address);
      else if (name) withoutAddress.push(name);
      card = null;
    } else card?.push(p);
  }
  // The same contact twice (e.g. exported from two lists) gets a unique id.
  const seen = new Set<string>();
  for (const a of addresses) {
    if (seen.has(a.id)) a.id = newId("vcard");
    seen.add(a.id);
  }
  return { addresses, withoutAddress };
}
