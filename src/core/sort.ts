/** Ordering for the recipient list and the print order. */
import { countryName } from "./countries";
import { destinationOf, type Address } from "./address";

export const SORT_KEYS = ["added", "name", "lastName", "postalCode", "country"] as const;
export type SortKey = (typeof SORT_KEYS)[number];

export const isSortKey = (v: unknown): v is SortKey => SORT_KEYS.includes(v as SortKey);

const displayName = (a: Address) => (a.name.trim() || a.lines?.[0] || "").trim();

/** Last word of the name, ignoring a trailing company form like "Oy" or "GmbH". */
export function lastNameOf(name: string): string {
  const words = name
    .replace(/[,/].*$/, "")
    .trim()
    .split(/\s+/)
    .filter((w) => !/^(oy|ab|oyj|ltd|gmbh|ag|lda|sa|inc|llc)\.?$/i.test(w));
  return words.at(-1) ?? "";
}

/**
 * Sorted copy of the list. Postal code and country orders put domestic mail
 * first, which is how post offices like bulk mail handed in.
 */
export function sortAddresses(list: Address[], key: SortKey, homeCountry: string, locale = "en"): Address[] {
  if (key === "added") return list;
  const collator = new Intl.Collator(locale, { sensitivity: "base", numeric: true });
  const home = homeCountry.toUpperCase();
  const dest = (a: Address) => destinationOf(a, home) || a.country.trim().toUpperCase() || "~";
  const domesticFirst = (a: Address, b: Address) => Number(dest(a) !== home) - Number(dest(b) !== home);
  const byCountry = (a: Address, b: Address) =>
    domesticFirst(a, b) || collator.compare(countryLabel(dest(a), a, locale), countryLabel(dest(b), b, locale));
  const byName = (a: Address, b: Address) => collator.compare(displayName(a), displayName(b));
  const byPostal = (a: Address, b: Address) => collator.compare(a.postalCode.replace(/\s/g, ""), b.postalCode.replace(/\s/g, ""));
  const compare: Record<Exclude<SortKey, "added">, (a: Address, b: Address) => number> = {
    name: byName,
    lastName: (a, b) => collator.compare(lastNameOf(displayName(a)), lastNameOf(displayName(b))) || byName(a, b),
    postalCode: (a, b) => byCountry(a, b) || byPostal(a, b) || byName(a, b),
    country: (a, b) => byCountry(a, b) || byName(a, b),
  };
  return [...list].sort(compare[key]);
}

function countryLabel(code: string, a: Address, locale: string): string {
  return code.length === 2 ? countryName(code, locale) : a.country;
}
