import { describe, expect, it } from "vitest";
import { labelRects, marginLeft, marginTop, matchesQuery, perPage, slugify, validateLayout, type Layout } from "./layout";
import { DEFAULT_LAYOUT_ID, PRESETS } from "./presets";

const byId = (id: string) => PRESETS.find((p) => p.id === id)!;

describe("presets", () => {
  it("are all valid and have unique ids", () => {
    expect(PRESETS.length).toBeGreaterThanOrEqual(20);
    expect(new Set(PRESETS.map((p) => p.id)).size).toBe(PRESETS.length);
    for (const p of PRESETS) expect(validateLayout(p), p.id).toEqual([]);
  });

  it("default is the user's 70×36 mm X2125X sheet", () => {
    const d = byId(DEFAULT_LAYOUT_ID);
    expect([d.cols, d.rows, d.labelWidth, d.labelHeight]).toEqual([3, 8, 70, 36]);
    expect(marginTop(d)).toBeCloseTo(4.5);
    expect(marginLeft(d)).toBeCloseTo(0);
  });

  it("L7160 matches Avery's template", () => {
    const p = byId("avery-l7160");
    expect(marginTop(p)).toBeCloseTo(15.15);
    expect(marginLeft(p)).toBeCloseTo(7.21, 2);
    const r = labelRects(p);
    expect(r).toHaveLength(21);
    expect(r[1].x - r[0].x).toBeCloseTo(66.04);
    expect(r[3].y - r[0].y).toBeCloseTo(38.1);
    expect([r[4].col, r[4].row]).toEqual([1, 1]);
  });

  it("5160 matches the US Letter template", () => {
    expect(marginLeft(byId("avery-5160"))).toBeCloseTo(4.7625, 2);
    expect(perPage(byId("avery-5160"))).toBe(30);
  });
});

describe("validateLayout", () => {
  const base: Layout = { id: "x", name: "X", page: "A4", cols: 3, rows: 8, labelWidth: 70, labelHeight: 36 };

  it("rejects a grid wider than the page", () => {
    expect(validateLayout({ ...base, labelWidth: 75 })).toEqual([{ code: "tooWide", params: { size: 225, page: 210 } }]);
  });

  it("rejects margins that push labels off the page", () => {
    expect(validateLayout({ ...base, cols: 1, marginLeft: 150 })[0].code).toBe("leftOverflow");
  });

  it("rejects padding larger than the label", () => {
    expect(validateLayout({ ...base, padding: 20 })[0].code).toBe("paddingTooLarge");
  });
});

describe("matchesQuery", () => {
  it("finds by code, compatible code and size", () => {
    const p = byId("avery-l7160");
    expect(matchesQuery(p, "l7160")).toBe(true);
    expect(matchesQuery(p, "4677")).toBe(true);
    expect(matchesQuery(p, "63,5x38,1")).toBe(true);
    expect(matchesQuery(p, "63.5 × 38.1")).toBe(true);
    expect(matchesQuery(p, "3474")).toBe(false);
  });
});

it("slugify makes safe ids", () => {
  expect(slugify("Toimiston Äärimmäinen arkki!")).toBe("toimiston-aarimmainen-arkki");
  expect(slugify("!!")).toBe("sheet");
});
