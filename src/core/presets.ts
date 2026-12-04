import type { Layout } from "./layout";

/**
 * Built-in label sheets.
 *
 * Label size and labels-per-sheet come from manufacturer / retailer product
 * data; margins are omitted where the grid is centred on the page (true for
 * these sheets). Always do a calibration print on plain paper first.
 */
export const DEFAULT_LAYOUT_ID = "x2125x-70x36";

const avery = (p: Omit<Layout, "page" | "manufacturer"> & Partial<Layout>): Layout => ({
  page: "A4",
  manufacturer: "Avery",
  cornerRadius: 2,
  ...p,
  builtin: true,
});

const zweckform = (p: Omit<Layout, "page" | "manufacturer"> & Partial<Layout>): Layout => ({
  page: "A4",
  manufacturer: "Avery Zweckform",
  ...p,
  builtin: true,
});

export const PRESETS: Layout[] = [
  // ---- 3 columns ---------------------------------------------------------
  {
    id: DEFAULT_LAYOUT_ID,
    name: "70 × 36 mm · X2125X",
    manufacturer: "Geneerinen",
    codes: ["X2125X"],
    page: "A4",
    cols: 3,
    rows: 8,
    labelWidth: 70,
    labelHeight: 36,
    builtin: true,
  },
  avery({ id: "avery-l7160", name: "Avery L7160 · 63,5 × 38,1 mm", codes: ["L7160", "J8160", "Herma 4677"], cols: 3, rows: 7, labelWidth: 63.5, labelHeight: 38.1, hGap: 2.54 }),
  avery({ id: "avery-l7159", name: "Avery L7159 · 63,5 × 33,9 mm", codes: ["L7159", "J8159"], cols: 3, rows: 8, labelWidth: 63.5, labelHeight: 33.9, hGap: 2.54 }),
  avery({ id: "avery-l7161", name: "Avery L7161 · 63,5 × 46,6 mm", codes: ["L7161", "J8161"], cols: 3, rows: 6, labelWidth: 63.5, labelHeight: 46.6, hGap: 2.54 }),
  zweckform({ id: "zweckform-3474", name: "Avery Zweckform 3474 · 70 × 37 mm", codes: ["3474", "Herma 4464"], cols: 3, rows: 8, labelWidth: 70, labelHeight: 37 }),
  zweckform({ id: "zweckform-3475", name: "Avery Zweckform 3475 · 70 × 36 mm", codes: ["3475", "3490"], cols: 3, rows: 8, labelWidth: 70, labelHeight: 36 }),
  zweckform({ id: "zweckform-3422", name: "Avery Zweckform 3422 · 70 × 35 mm", codes: ["3422"], cols: 3, rows: 8, labelWidth: 70, labelHeight: 35 }),
  zweckform({ id: "zweckform-3481", name: "Avery Zweckform 3481 · 70 × 41 mm", codes: ["3481"], cols: 3, rows: 7, labelWidth: 70, labelHeight: 41 }),
  zweckform({ id: "zweckform-3652", name: "Avery Zweckform 3652 · 70 × 42,3 mm", codes: ["3652"], cols: 3, rows: 7, labelWidth: 70, labelHeight: 42.3 }),
  zweckform({ id: "zweckform-3421", name: "Avery Zweckform 3421 · 70 × 25,4 mm", codes: ["3421"], cols: 3, rows: 11, labelWidth: 70, labelHeight: 25.4 }),
  // ---- 2 columns ---------------------------------------------------------
  avery({ id: "avery-l7163", name: "Avery L7163 · 99,1 × 38,1 mm", codes: ["L7163", "J8163"], cols: 2, rows: 7, labelWidth: 99.1, labelHeight: 38.1, hGap: 2.5 }),
  avery({ id: "avery-l7162", name: "Avery L7162 · 99,1 × 33,9 mm", codes: ["L7162", "J8162"], cols: 2, rows: 8, labelWidth: 99.1, labelHeight: 33.9, hGap: 2.5 }),
  avery({ id: "avery-l7173", name: "Avery L7173 · 99,1 × 57 mm", codes: ["L7173", "J8173"], cols: 2, rows: 5, labelWidth: 99.1, labelHeight: 57, hGap: 2.5 }),
  avery({ id: "avery-l7165", name: "Avery L7165 · 99,1 × 67,7 mm", codes: ["L7165", "J8165"], cols: 2, rows: 4, labelWidth: 99.1, labelHeight: 67.7, hGap: 2.5 }),
  zweckform({ id: "zweckform-3425", name: "Avery Zweckform 3425 · 105 × 57 mm", codes: ["3425"], cols: 2, rows: 5, labelWidth: 105, labelHeight: 57 }),
  zweckform({ id: "zweckform-3427", name: "Avery Zweckform 3427 · 105 × 74 mm", codes: ["3427"], cols: 2, rows: 4, labelWidth: 105, labelHeight: 74 }),
  // ---- small ---------------------------------------------------------------
  zweckform({ id: "zweckform-3651", name: "Avery Zweckform 3651 · 52,5 × 29,7 mm", codes: ["3651"], cols: 4, rows: 10, labelWidth: 52.5, labelHeight: 29.7, padding: 2 }),
  avery({ id: "avery-l7651", name: "Avery L7651 · 38,1 × 21,2 mm", codes: ["L7651", "J8651"], cols: 5, rows: 13, labelWidth: 38.1, labelHeight: 21.2, hGap: 2.54, padding: 1.5 }),
  // ---- US Letter -----------------------------------------------------------
  avery({ id: "avery-5160", name: "Avery 5160 · 2⅝ × 1 in (US Letter)", codes: ["5160", "8160"], page: "Letter", cols: 3, rows: 10, labelWidth: 66.675, labelHeight: 25.4, hGap: 3.175, marginTop: 12.7, padding: 2 }),
  avery({ id: "avery-5163", name: "Avery 5163 · 4 × 2 in (US Letter)", codes: ["5163", "8163"], page: "Letter", cols: 2, rows: 5, labelWidth: 101.6, labelHeight: 50.8, hGap: 4.7625, marginTop: 12.7 }),
];
