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
  /** Where the address came from, e.g. "google" | "manual" | "csv" | "demo". */
  source?: string;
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
const NO_REGION = new Set(["FI", "SE", "NO", "DK", "EE", "DE", "AT", "CH", "NL", "BE", "FR"]);

const COUNTRY_NAMES: Record<string, string> = {
  suomi: "FI", finland: "FI",
  ruotsi: "SE", sweden: "SE", sverige: "SE",
  norja: "NO", norway: "NO", norge: "NO",
  tanska: "DK", denmark: "DK", danmark: "DK",
  viro: "EE", estonia: "EE", eesti: "EE",
  saksa: "DE", germany: "DE", deutschland: "DE",
  "united states": "US", usa: "US", yhdysvallat: "US",
  "united kingdom": "GB", uk: "GB", "iso-britannia": "GB",
};

export function countryCodeOf(a: Address): string {
  if (a.countryCode.trim()) return a.countryCode.trim().toUpperCase();
  return COUNTRY_NAMES[a.country.trim().toLowerCase()] ?? "";
}

export function isDomestic(a: Address, homeCountry: string): boolean {
  const code = countryCodeOf(a);
  if (code) return code === homeCountry.toUpperCase();
  return !a.country.trim(); // no country information → assume domestic
}

function splitLines(text: string): string[] {
  return text.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
}

/**
 * Lines printed on the label.
 *
 * Hand-edited `lines` win. Otherwise fields are laid out by the destination
 * country's convention; domestic Finnish mail follows Posti ("00100 HELSINKI")
 * and foreign mail gets the country in capitals on the last line.
 */
export function formatAddress(a: Address, homeCountry = "FI"): string[] {
  if (a.lines && a.lines.some((l) => l.trim())) {
    return a.lines.map((l) => l.trim()).filter(Boolean);
  }
  const lines: string[] = [];
  if (a.name.trim()) lines.push(a.name.trim());
  for (const part of [a.street, a.extended, a.poBox]) lines.push(...splitLines(part));

  const code = countryCodeOf(a);
  const domestic = isDomestic(a, homeCountry);
  const postal = a.postalCode.trim();
  const city = a.city.trim();
  const region = a.region.trim();

  let locality: string;
  if (CODE_AFTER_CITY.has(code)) {
    const cityPart = [city, region].filter(Boolean).join(", ");
    locality = [cityPart, postal].filter(Boolean).join(" ");
  } else {
    const upper = code === "FI" || (code === "" && homeCountry.toUpperCase() === "FI");
    locality = [postal, upper ? city.toUpperCase() : city].filter(Boolean).join(" ");
    if (region && !NO_REGION.has(code)) locality = locality ? `${locality}, ${region}` : region;
  }
  if (locality) lines.push(locality);

  if (!domestic) {
    const country = a.country.trim() || code;
    if (country) lines.push(country.toUpperCase());
  }
  return lines;
}
