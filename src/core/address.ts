import { countryFromText, countryName, isKnownCode } from "./countries";

/** A postal address for one recipient. */
export interface Address {
  /** Stable id within the current list (Google resource name or generated). */
  id: string;
  name: string;
  street: string;
  extended: string;
  poBox: string;
  postalCode: string;
  city: string;
  region: string;
  country: string;
  countryCode: string;
  /** Hand-edited label lines; when non-empty they are printed as-is. */
  lines?: string[];
  /** Where the address came from, e.g. "google" | "manual" | "file" | "paste" | "demo". */
  source?: string;
  /** Changed by hand in this app; `original` keeps the imported version for "restore". */
  edited?: boolean;
  original?: Omit<Address, "original">;
  /** All postal addresses of a contact that has several (e.g. home and work). */
  alternatives?: AltAddress[];
  /** Which of `alternatives` the fields above come from. */
  altIndex?: number;
  /** The user chose `altIndex` (kept when contacts are fetched again). */
  altPicked?: boolean;
  /** A combined label for one household: the recipients it was made from. */
  members?: Address[];
}

export const POSTAL_FIELDS = ["street", "extended", "poBox", "postalCode", "city", "region", "country", "countryCode"] as const;
export type PostalFields = Pick<Address, (typeof POSTAL_FIELDS)[number]> & { lines?: string[] };

export interface AltAddress {
  /** The contact's own label for it, e.g. "Home", "Work", "Cottage". */
  label: string;
  fields: PostalFields;
}

/** Use another of the contact's addresses. Hand edits are dropped, the choice is remembered. */
export function chooseAlternative(a: Address, index: number): Address {
  const alt = a.alternatives?.[index];
  if (!alt) return a;
  const { original: _o, edited: _e, ...rest } = a;
  const next: Address = { ...rest, ...alt.fields, lines: alt.fields.lines, altIndex: index, altPicked: true };
  if (!next.lines?.length) delete next.lines;
  return next;
}

/**
 * After fetching from Google again, keep the address the user had picked
 * (matched by its label, or by postal code and street if the label changed).
 */
export function carryAlternative(previous: Address, fresh: Address): Address {
  if (!previous.altPicked || previous.altIndex === undefined || !fresh.alternatives?.length) return fresh;
  const was = previous.alternatives?.[previous.altIndex];
  if (!was) return fresh;
  const same = (x: AltAddress) =>
    x.label === was.label || (x.fields.postalCode === was.fields.postalCode && x.fields.street === was.fields.street);
  const i = fresh.alternatives.findIndex(same);
  return i < 0 || i === fresh.altIndex ? { ...fresh, altPicked: i >= 0 || undefined } : chooseAlternative(fresh, i);
}

let counter = 0;
export function newId(prefix = "a"): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}-${counter}`;
}

export function emptyAddress(partial: Partial<Address> = {}): Address {
  return {
    id: partial.id ?? newId(),
    name: "",
    street: "",
    extended: "",
    poBox: "",
    postalCode: "",
    city: "",
    region: "",
    country: "",
    countryCode: "",
    ...partial,
  };
}

export function hasPostalData(a: Address): boolean {
  return Boolean(a.lines?.some((l) => l.trim()) || a.street || a.poBox || a.postalCode || a.city);
}

// Countries where the postal code comes after the city ("City, REGION CODE").
const CODE_AFTER_CITY = new Set(["US", "CA", "AU", "GB", "IE", "NZ"]);
// Countries whose addresses do not use a region line.
const NO_REGION = new Set(["FI", "SE", "NO", "DK", "EE", "DE", "AT", "CH", "NL", "BE", "FR", "PT", "ES", "IT", "PL"]);

/** ISO code of the destination: explicit code, else recognised country name; "" if none. */
export function countryCodeOf(a: Address): string {
  if (a.countryCode.trim() && isKnownCode(a.countryCode.trim())) return a.countryCode.trim().toUpperCase();
  return countryFromText(a.country);
}

/** Domestic = same as home country, or no country information at all. */
export function isDomestic(a: Address, homeCountry: string): boolean {
  const code = countryCodeOf(a);
  if (code) return code === homeCountry.toUpperCase();
  return !a.country.trim();
}

/** Destination ISO code, treating "no country" as the home country. */
export function destinationOf(a: Address, homeCountry: string): string {
  return countryCodeOf(a) || (a.country.trim() ? "" : homeCountry.toUpperCase());
}

function splitLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Lines printed on the label.
 *
 * Hand-written `lines` win. Otherwise fields are laid out by the destination
 * country's convention. Following Posti and UPU guidance, the locality is in
 * capitals for Finnish and all international mail, and foreign mail gets the
 * country in capitals on the last line.
 */
export function formatAddress(a: Address, homeCountry = "FI"): string[] {
  if (a.lines && a.lines.some((l) => l.trim())) {
    return a.lines.map((l) => l.trim()).filter(Boolean);
  }
  const lines: string[] = [];
  if (a.name.trim()) lines.push(a.name.trim());
  for (const part of [a.street, a.extended, a.poBox]) lines.push(...splitLines(part));

  const home = homeCountry.toUpperCase();
  const domestic = isDomestic(a, home);
  const dest = destinationOf(a, home);
  const postal = a.postalCode.trim();
  const region = a.region.trim();
  const city = !domestic || dest === "FI" ? a.city.trim().toUpperCase() : a.city.trim();

  let locality: string;
  if (CODE_AFTER_CITY.has(dest)) {
    const cityPart = [city, region].filter(Boolean).join(", ");
    locality = [cityPart, postal].filter(Boolean).join(" ");
  } else {
    locality = [postal, city].filter(Boolean).join(" ");
    if (region && !NO_REGION.has(dest)) locality = locality ? `${locality}, ${region}` : region;
  }
  if (locality) lines.push(locality);

  if (!domestic) {
    const country = a.country.trim() || countryName(dest, "en");
    if (country) lines.push(country.toUpperCase());
  }
  return lines;
}

export type AddressIssue = "noName" | "noStreet" | "noPostalCode" | "noCity" | "unknownCountry";

/** Missing pieces worth flagging in the UI (not enforced). */
export function addressIssues(a: Address, homeCountry = "FI"): AddressIssue[] {
  if (a.lines && a.lines.some((l) => l.trim())) {
    return a.lines.filter((l) => l.trim()).length < 2 ? ["noStreet"] : [];
  }
  const issues: AddressIssue[] = [];
  if (!a.name.trim()) issues.push("noName");
  if (!a.street.trim() && !a.poBox.trim()) issues.push("noStreet");
  if (!a.postalCode.trim() && destinationOf(a, homeCountry) !== "IE") issues.push("noPostalCode");
  if (!a.city.trim()) issues.push("noCity");
  if (a.country.trim() && !countryCodeOf(a)) issues.push("unknownCountry");
  return issues;
}
