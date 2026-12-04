/**
 * "How many stamps do I need to buy?" – groups recipients by postage zone
 * and turns stamps-per-item, pack size and price into a shopping list.
 */
import { destinationOf, type Address } from "./address";
import { EUROPE } from "./countries";

export type Zone = "domestic" | "europe" | "world" | "unknown";
export const ZONES: Zone[] = ["domestic", "europe", "world"];

export interface ZoneSettings {
  /** Stamps needed per item (heavier/bigger cards may need 2). */
  perItem: number;
  /** Optional: stamps per sheet/booklet sold. */
  packSize: number | null;
  /** Optional: price of one stamp. */
  price: number | null;
  /** Stamps already at home. */
  owned: number;
}

export interface StampSettings {
  zones: Record<Exclude<Zone, "unknown">, ZoneSettings>;
  /** Treat Europe and the rest of the world as one "international" zone. */
  splitInternational: boolean;
  currency: string;
}

const zone = (): ZoneSettings => ({ perItem: 1, packSize: null, price: null, owned: 0 });

export function defaultStampSettings(currency = "EUR"): StampSettings {
  return { zones: { domestic: zone(), europe: zone(), world: zone() }, splitInternational: true, currency };
}

const CURRENCY: Record<string, string> = {
  US: "USD",
  GB: "GBP",
  SE: "SEK",
  NO: "NOK",
  DK: "DKK",
  CH: "CHF",
  PL: "PLN",
  CZ: "CZK",
  HU: "HUF",
  BR: "BRL",
  CA: "CAD",
  AU: "AUD",
  JP: "JPY",
  IS: "ISK",
};
export function currencyFor(homeCountry: string): string {
  return CURRENCY[homeCountry.toUpperCase()] ?? "EUR";
}

export function zoneOf(a: Address, homeCountry: string, split = true): Zone {
  const dest = destinationOf(a, homeCountry);
  if (!dest) return "unknown";
  if (dest === homeCountry.toUpperCase()) return "domestic";
  if (!split) return "world";
  return EUROPE.has(dest) ? "europe" : "world";
}

export interface ZoneRow {
  zone: Exclude<Zone, "unknown">;
  items: number;
  stamps: number;
  toBuy: number;
  packs: number | null;
  /** Stamps bought when rounding up to whole packs. */
  bought: number;
  cost: number | null;
}

export interface StampSummary {
  rows: ZoneRow[];
  totalItems: number;
  totalToBuy: number;
  totalCost: number | null;
  /** Countries (ISO) → recipients, for the breakdown. */
  countries: { code: string; count: number; zone: Zone }[];
  /** Recipients whose country could not be recognised (counted as "world"). */
  unknown: number;
}

export function summarizeStamps(addresses: Address[], homeCountry: string, s: StampSettings, itemsPerRecipient = 1): StampSummary {
  const counts: Record<Exclude<Zone, "unknown">, number> = { domestic: 0, europe: 0, world: 0 };
  const byCountry = new Map<string, { count: number; zone: Zone }>();
  let unknown = 0;
  for (const a of addresses) {
    const z = zoneOf(a, homeCountry, s.splitInternational);
    if (z === "unknown") unknown++;
    counts[z === "unknown" ? "world" : z] += itemsPerRecipient;
    const code = destinationOf(a, homeCountry) || "??";
    const e = byCountry.get(code) ?? { count: 0, zone: z };
    e.count++;
    byCountry.set(code, e);
  }
  const zones: Exclude<Zone, "unknown">[] = s.splitInternational ? ["domestic", "europe", "world"] : ["domestic", "world"];
  let anyPrice = false;
  const rows = zones.map((zone): ZoneRow => {
    const cfg = s.zones[zone];
    const items = counts[zone];
    const stamps = items * Math.max(1, cfg.perItem || 1);
    const toBuy = Math.max(0, stamps - Math.max(0, cfg.owned || 0));
    const packs = cfg.packSize && cfg.packSize > 0 ? Math.ceil(toBuy / cfg.packSize) : null;
    const bought = packs != null ? packs * cfg.packSize! : toBuy;
    const cost = cfg.price != null && cfg.price >= 0 ? bought * cfg.price : null;
    if (cost != null && items) anyPrice = true;
    return { zone, items, stamps, toBuy, packs, bought, cost };
  });
  const totalCost = anyPrice ? rows.reduce((sum, r) => sum + (r.cost ?? 0), 0) : null;
  return {
    rows,
    totalItems: rows.reduce((n, r) => n + r.items, 0),
    totalToBuy: rows.reduce((n, r) => n + r.bought, 0),
    totalCost,
    countries: [...byCountry].map(([code, v]) => ({ code, ...v })).sort((a, b) => b.count - a.count || a.code.localeCompare(b.code)),
    unknown,
  };
}
