/**
 * Pure layout planning: which address goes on which label, at what font size
 * and where each text line sits. Both the PDF renderer and the on-screen
 * preview draw from the same plan, so the preview matches the print.
 */
import { formatAddress, type Address } from "./address";
import { DEFAULT_PADDING, labelRects, perPage, type LabelRect, type Layout } from "./layout";

export type Align = "left" | "center" | "block";

export interface RenderOptions {
  /** Labels to leave empty at the start (partially used sheet). */
  skip: number;
  /** Specific label positions (0-based, first page) marked as already used. */
  usedSlots: number[];
  copies: number;
  /** Draw label outlines into the PDF (calibration / plain paper test). */
  outline: boolean;
  /** Printer correction in mm: + moves print right / down. */
  offsetX: number;
  offsetY: number;
  /** Maximum font size in pt; text shrinks to fit down to minFontSize. */
  fontSize: number;
  minFontSize: number;
  /** Built-in PDF font, or "custom" for the user's own TrueType font. */
  fontFamily: FontFamily;
  align: Align;
  homeCountry: string;
}

export const FONT_FAMILIES = ["helvetica", "times", "courier", "custom"] as const;
export type FontFamily = (typeof FONT_FAMILIES)[number];

export const DEFAULT_OPTIONS: RenderOptions = {
  skip: 0,
  usedSlots: [],
  copies: 1,
  outline: false,
  offsetX: 0,
  offsetY: 0,
  fontSize: 12,
  minFontSize: 6,
  fontFamily: "helvetica",
  align: "block",
  homeCountry: "FI",
};

/** Measures text width in mm for a font size in pt. */
export type Measure = (text: string, sizePt: number) => number;

export const PT_TO_MM = 25.4 / 72;
export const LINE_HEIGHT = 1.2;

export interface PlacedText {
  lines: string[];
  fontSize: number;
  /** x (mm) of each line's left edge and its baseline y (mm), offsets included. */
  xs: number[];
  baselines: number[];
  truncated: boolean;
}

export interface PlacedLabel {
  rect: LabelRect;
  address: Address | null;
  text: PlacedText | null;
}

export interface PagePlan {
  labels: PlacedLabel[];
}

export function normalizeOptions(partial: Partial<RenderOptions> = {}): RenderOptions {
  const o = { ...DEFAULT_OPTIONS, ...partial };
  const clamp = (v: number, lo: number, hi: number, d: number) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
  o.skip = Math.floor(clamp(Number(o.skip), 0, 10_000, 0));
  o.copies = Math.floor(clamp(Number(o.copies), 1, 100, 1));
  o.offsetX = clamp(Number(o.offsetX), -20, 20, 0);
  o.offsetY = clamp(Number(o.offsetY), -20, 20, 0);
  o.fontSize = clamp(Number(o.fontSize), 4, 36, DEFAULT_OPTIONS.fontSize);
  o.minFontSize = clamp(Number(o.minFontSize), 3, o.fontSize, Math.min(6, o.fontSize));
  o.usedSlots = Array.isArray(o.usedSlots) ? [...new Set(o.usedSlots.filter((n) => Number.isInteger(n) && n >= 0))] : [];
  if (!["left", "center", "block"].includes(o.align)) o.align = "block";
  if (!FONT_FAMILIES.includes(o.fontFamily)) o.fontFamily = "helvetica";
  o.homeCountry = (o.homeCountry || "FI").toUpperCase();
  return o;
}

/** Fit lines into a box: largest size that fits, else truncate at min size. */
export function fitText(
  lines: string[],
  measure: Measure,
  maxSize: number,
  minSize: number,
  boxW: number,
  boxH: number,
): { size: number; lines: string[]; truncated: boolean } {
  for (let size = maxSize; size >= minSize - 1e-9; size -= 0.25) {
    const widest = Math.max(0, ...lines.map((l) => measure(l, size)));
    if (widest <= boxW && lines.length * size * LINE_HEIGHT * PT_TO_MM <= boxH) return { size, lines, truncated: false };
  }
  const size = minSize;
  const maxLines = Math.max(1, Math.floor(boxH / (size * LINE_HEIGHT * PT_TO_MM)));
  const fitted = lines.slice(0, maxLines).map((line) => {
    if (measure(line, size) <= boxW) return line;
    let s = line;
    while (s && measure(s + "…", size) > boxW) s = s.slice(0, -1);
    return s + "…";
  });
  return { size, lines: fitted, truncated: true };
}

export function placeText(lines: string[], rect: LabelRect, layout: Layout, o: RenderOptions, measure: Measure): PlacedText | null {
  if (!lines.length) return null;
  const pad = layout.padding ?? DEFAULT_PADDING;
  const boxW = rect.width - 2 * pad;
  const boxH = rect.height - 2 * pad;
  const fit = fitText(lines, measure, o.fontSize, o.minFontSize, boxW, boxH);
  const leading = fit.size * LINE_HEIGHT * PT_TO_MM;
  const blockH = fit.lines.length * leading;
  const widths = fit.lines.map((l) => measure(l, fit.size));
  const left = rect.x + pad + o.offsetX;
  const top = rect.y + pad + (boxH - blockH) / 2 + o.offsetY;
  const blockLeft = left + (boxW - Math.max(...widths)) / 2;
  // Baseline sits ~80 % down the em box, centred within the line's leading.
  const ascent = fit.size * PT_TO_MM * (0.8 + (LINE_HEIGHT - 1) / 2);
  return {
    lines: fit.lines,
    fontSize: fit.size,
    xs: widths.map((w) => (o.align === "left" ? left : o.align === "center" ? left + (boxW - w) / 2 : blockLeft)),
    baselines: fit.lines.map((_, i) => top + i * leading + ascent),
    truncated: fit.truncated,
  };
}

/**
 * Sequence of label slots: used/skipped positions stay empty, then each
 * address × copies fills the next free slot.
 */
export function assignSlots(addresses: Address[], layout: Layout, o: RenderOptions): (Address | null)[] {
  const used = new Set(o.usedSlots.filter((i) => i < perPage(layout)));
  for (let i = 0; i < o.skip; i++) used.add(i);
  const queue: Address[] = [];
  for (const a of addresses) for (let c = 0; c < o.copies; c++) queue.push(a);
  const slots: (Address | null)[] = [];
  let i = 0;
  while (queue.length) {
    slots.push(used.has(i) ? null : queue.shift()!);
    i++;
  }
  return slots;
}

export function planPages(addresses: Address[], layout: Layout, options: Partial<RenderOptions>, measure: Measure): PagePlan[] {
  const o = normalizeOptions(options);
  const rects = labelRects(layout);
  const slots = assignSlots(addresses, layout, o);
  const n = perPage(layout);
  const pages = Math.max(1, Math.ceil(slots.length / n));
  const plan: PagePlan[] = [];
  for (let p = 0; p < pages; p++) {
    plan.push({
      labels: rects.map((rect) => {
        const address = slots[p * n + rect.index] ?? null;
        const text = address ? placeText(formatAddress(address, o.homeCountry), rect, layout, o, measure) : null;
        return { rect, address, text };
      }),
    });
  }
  return plan;
}

/** Number of labels that will be used, incl. skipped ones. */
export function slotCount(addresses: number, layout: Layout, options: Partial<RenderOptions>): number {
  const o = normalizeOptions(options);
  return assignSlots(
    Array.from({ length: addresses }, (_, i) => ({ id: String(i) }) as Address),
    layout,
    o,
  ).length;
}
