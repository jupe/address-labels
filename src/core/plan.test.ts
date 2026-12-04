import { describe, expect, it } from "vitest";
import { emptyAddress } from "./address";
import { assignSlots, fitText, normalizeOptions, planPages, slotCount } from "./plan";
import { PRESETS } from "./presets";
import { createMeasure, renderCalibrationPdf, renderPdf, toPrintable } from "./pdf";

const sheet = PRESETS.find((p) => p.id === "avery-l7160")!; // 3×7
const measure = createMeasure();
const people = (n: number) =>
  Array.from({ length: n }, (_, i) =>
    emptyAddress({ id: `p${i}`, name: `Henkilö ${i + 1}`, street: "Katu 1", postalCode: "00100", city: "Helsinki" }),
  );

const pageCount = (pdf: string) => (pdf.match(/\/Type \/Page\b(?!s)/g) ?? []).length;

describe("slots", () => {
  it("skips the first N labels and repeats copies", () => {
    const slots = assignSlots(people(2), sheet, normalizeOptions({ skip: 2, copies: 2 }));
    expect(slots.map((s) => s?.id ?? null)).toEqual([null, null, "p0", "p0", "p1", "p1"]);
  });

  it("leaves individually marked used labels empty", () => {
    const slots = assignSlots(people(3), sheet, normalizeOptions({ usedSlots: [1, 3] }));
    expect(slots.map((s) => s?.id ?? null)).toEqual(["p0", null, "p1", null, "p2"]);
  });

  it("counts slots incl. skipped", () => {
    expect(slotCount(20, sheet, { skip: 5 })).toBe(25);
  });
});

describe("planPages", () => {
  it("spills to a second page", () => {
    const plan = planPages(people(22), sheet, {}, measure);
    expect(plan).toHaveLength(2);
    expect(plan[1].labels.filter((l) => l.address)).toHaveLength(1);
  });

  it("keeps text inside the label, centred vertically", () => {
    const [page] = planPages(people(1), sheet, {}, measure);
    const { rect, text } = page.labels[0];
    expect(text).not.toBeNull();
    expect(text!.xs[0]).toBeGreaterThanOrEqual(rect.x + 3 - 1e-6);
    expect(text!.baselines.at(-1)!).toBeLessThan(rect.y + rect.height - 3);
    const mid = (text!.baselines[0] + text!.baselines.at(-1)!) / 2;
    expect(Math.abs(mid - (rect.y + rect.height / 2))).toBeLessThan(3);
  });

  it("applies printer offsets to text", () => {
    const a = planPages(people(1), sheet, {}, measure)[0].labels[0].text!;
    const b = planPages(people(1), sheet, { offsetX: 1.5, offsetY: -1 }, measure)[0].labels[0].text!;
    expect(b.xs[0] - a.xs[0]).toBeCloseTo(1.5);
    expect(b.baselines[0] - a.baselines[0]).toBeCloseTo(-1);
  });
});

describe("fitText", () => {
  it("shrinks long lines and truncates when even the minimum is too big", () => {
    const long = "Erittäin pitkä nimi joka ei millään mahdu tarraan yhdelle riville";
    const shrunk = fitText(["Lyhyt", "Vähän pidempi rivi"], measure, 11, 6, 30, 30);
    expect(shrunk.size).toBeLessThan(11);
    expect(shrunk.truncated).toBe(false);
    const cut = fitText([long], measure, 11, 6, 30, 30);
    expect(cut.truncated).toBe(true);
    expect(cut.lines[0].endsWith("…")).toBe(true);
    expect(measure(cut.lines[0], 6)).toBeLessThanOrEqual(30);
  });
});

describe("pdf", () => {
  it("renders one page per sheet", () => {
    expect(pageCount(renderPdf(people(5), sheet).output())).toBe(1);
    expect(pageCount(renderPdf(people(30), sheet, { outline: true }).output())).toBe(2);
  });

  it("uses the exact page size (A4 in pt)", () => {
    const out = renderPdf(people(1), sheet).output();
    expect(out).toMatch(/\/MediaBox \[0 0 595\.2\d* 841\.8\d*\]/);
  });

  it("renders a calibration page", () => {
    expect(pageCount(renderCalibrationPdf(sheet, { offsetX: 1 }).output())).toBe(1);
  });

  it("keeps Finnish letters and transliterates the rest", () => {
    expect(toPrintable("Ääkkönen Åström")).toBe("Ääkkönen Åström");
    expect(toPrintable("Łódź Dvořák")).toBe("Lódz Dvorák");
  });
});
