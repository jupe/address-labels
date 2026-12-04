import { describe, expect, it } from "vitest";
import { emptyAddress } from "./address";
import { currencyFor, defaultStampSettings, summarizeStamps, zoneOf } from "./stamps";

const fi = emptyAddress({ name: "A", city: "Helsinki" });
const se = emptyAddress({ name: "B", city: "Stockholm", country: "Ruotsi" });
const us = emptyAddress({ name: "C", city: "Boston", countryCode: "US" });
const odd = emptyAddress({ name: "D", city: "X", country: "Atlantis" });

describe("zoneOf", () => {
  it("classifies by destination relative to home", () => {
    expect([fi, se, us, odd].map((a) => zoneOf(a, "FI"))).toEqual(["domestic", "europe", "world", "unknown"]);
    expect(zoneOf(fi, "DE")).toBe("domestic"); // no country = domestic wherever home is
    expect(zoneOf(se, "FI", false)).toBe("world");
  });
});

describe("summarizeStamps", () => {
  it("counts stamps, subtracts owned ones and rounds up to packs", () => {
    const s = defaultStampSettings();
    s.zones.domestic = { perItem: 1, packSize: 10, price: 1.95, owned: 3 };
    s.zones.world = { perItem: 2, packSize: null, price: 3, owned: 0 };
    const r = summarizeStamps([fi, fi, fi, fi, fi, se, us, odd], "FI", s);
    const dom = r.rows.find((x) => x.zone === "domestic")!;
    expect(dom).toMatchObject({ items: 5, stamps: 5, toBuy: 2, packs: 1, bought: 10 });
    expect(dom.cost).toBeCloseTo(19.5);
    const world = r.rows.find((x) => x.zone === "world")!;
    expect(world).toMatchObject({ items: 2, stamps: 4, toBuy: 4, bought: 4, cost: 12 });
    expect(r.unknown).toBe(1);
    expect(r.totalItems).toBe(8);
    expect(r.totalCost).toBeCloseTo(31.5); // europe has no price → not included
    expect(r.countries[0]).toEqual({ code: "FI", count: 5, zone: "domestic" });
  });

  it("merges Europe into international when not split", () => {
    const s = { ...defaultStampSettings(), splitInternational: false };
    const r = summarizeStamps([se, us], "FI", s);
    expect(r.rows.map((x) => [x.zone, x.items])).toEqual([
      ["domestic", 0],
      ["world", 2],
    ]);
    expect(r.totalCost).toBeNull();
  });

  it("multiplies by items per recipient", () => {
    expect(summarizeStamps([fi], "FI", defaultStampSettings(), 3).rows[0].stamps).toBe(3);
  });
});

it("picks a currency for the home country", () => {
  expect([currencyFor("FI"), currencyFor("se"), currencyFor("BR")]).toEqual(["EUR", "SEK", "BRL"]);
});
