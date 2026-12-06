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
  /** Print the first line (the recipient's name) in bold. */
  boldName: boolean;
  /** Line height as a multiple of the font size. */
  lineSpacing: number;
  /** Optional small return-address line printed at the top of every label. */
  sender: string;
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
  boldName: false,
  lineSpacing: 1.2,
  sender: "",
  align: "block",
  homeCountry: "FI",
};

/** Measures text width in mm for a font size in pt (optionally in bold). */
export type Measure = (text: string, sizePt: number, bold?: boolean) => number;

export const LINE_SPACINGS = [1.05, 1.2, 1.35, 1.5] as const;
/** Sender line size relative to the address text, and its bounds in pt. */
const SENDER_RATIO = 0.6;
const SENDER_MIN = 4.5;
const SENDER_MAX = 8;
/** Space between the sender line and the address (mm). */
const SENDER_GAP = 1;

export const PT_TO_MM = 25.4 / 72;
export const LINE_HEIGHT = 1.2;

export interface PlacedSender {
  text: string;
  fontSize: number;
  x: number;
  baseline: number;
}

export interface PlacedText {
  lines: string[];
  fontSize: number;
  /** The recipient's name is printed in bold. */
  boldFirst: boolean;
  nameLines: number;
  lineSpacing: number;
  sender: PlacedSender | null;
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
  o.boldName = o.boldName === true;
  o.lineSpacing = clamp(Number(o.lineSpacing), 1, 2, DEFAULT_OPTIONS.lineSpacing);
  o.sender = typeof o.sender === "string" ? o.sender.replace(/\s+/g, " ").trim().slice(0, 200) : "";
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
  lineSpacing: number = LINE_HEIGHT,
  boldFirst = false,
  nameLines = 1,
): { size: number; lines: string[]; truncated: boolean } {
  const width = (l: string, i: number, size: number) => measure(l, size, boldFirst && i < nameLines);
  for (let size = maxSize; size >= minSize - 1e-9; size -= 0.25) {
    const widest = Math.max(0, ...lines.map((l, i) => width(l, i, size)));
    if (widest <= boxW && lines.length * size * lineSpacing * PT_TO_MM <= boxH) return { size, lines, truncated: false };
  }
  const size = minSize;
  const maxLines = Math.max(1, Math.floor(boxH / (size * lineSpacing * PT_TO_MM)));
  const fitted = lines.slice(0, maxLines).map((line, i) => ellipsize(line, (t) => width(t, i, size), boxW));
  return { size, lines: fitted, truncated: true };
}

function ellipsize(line: string, width: (t: string) => number, boxW: number): string {
  if (width(line) <= boxW) return line;
  let s = line;
  while (s && width(s + "…") > boxW) s = s.slice(0, -1);
  return s + "…";
}

/** The sender line: smaller than the address, shrunk or shortened to fit one line. */
function placeSender(text: string, left: number, top: number, boxW: number, o: RenderOptions, measure: Measure): PlacedSender {
  let size = Math.min(SENDER_MAX, Math.max(SENDER_MIN, o.fontSize * SENDER_RATIO));
  while (size > SENDER_MIN && measure(text, size) > boxW) size = Math.max(SENDER_MIN, size - 0.25);
  const fitted = ellipsize(text, (t) => measure(t, size), boxW);
  return { text: fitted, fontSize: size, x: left, baseline: top + size * PT_TO_MM * 0.85 };
}

export function placeText(
  lines: string[],
  rect: LabelRect,
  layout: Layout,
  o: RenderOptions,
  measure: Measure,
  boldFirst = false,
  wrapName = false,
): PlacedText | null {
  if (!lines.length) return null;
  const pad = layout.padding ?? DEFAULT_PADDING;
  const boxW = rect.width - 2 * pad;
  let boxTop = rect.y + pad + o.offsetY;
  let boxH = rect.height - 2 * pad;
  const left = rect.x + pad + o.offsetX;

  let sender: PlacedSender | null = null;
  if (o.sender) {
    sender = placeSender(o.sender, left, boxTop, boxW, o, measure);
    const used = sender.fontSize * PT_TO_MM * 1.1 + SENDER_GAP;
    boxTop += used;
    boxH -= used;
  }

  const spacing = o.lineSpacing;
  let nameLines = 1;
  let fit = fitText(lines, measure, o.fontSize, o.minFontSize, boxW, boxH, spacing, boldFirst);
  if (wrapName && fit.truncated && measure(lines[0], o.minFontSize, boldFirst) > boxW) {
    for (let size = o.fontSize; ; size = Math.max(o.minFontSize, size - 0.25)) {
      const wrapped: string[] = [];
      for (const word of lines[0].split(/\s+/)) {
        const last = wrapped.length - 1;
        const next = last < 0 ? word : `${wrapped[last]} ${word}`;
        if (last >= 0 && measure(next, size, boldFirst) > boxW) wrapped.push(word);
        else if (last < 0) wrapped.push(word);
        else wrapped[last] = next;
      }
      const candidate = fitText([...wrapped, ...lines.slice(1)], measure, size, size, boxW, boxH, spacing, boldFirst, wrapped.length);
      if (!candidate.truncated) {
        fit = candidate;
        nameLines = wrapped.length;
        break;
      }
      if (size === o.minFontSize) break;
    }
  }
  const leading = fit.size * spacing * PT_TO_MM;
  const blockH = fit.lines.length * leading;
  const widths = fit.lines.map((l, i) => measure(l, fit.size, boldFirst && i < nameLines));
  const top = boxTop + (boxH - blockH) / 2;
  const blockLeft = left + (boxW - Math.max(...widths)) / 2;
  // Baseline sits ~80 % down the em box, centred within the line's leading.
  const ascent = fit.size * PT_TO_MM * (0.8 + (spacing - 1) / 2);
  return {
    lines: fit.lines,
    fontSize: fit.size,
    boldFirst,
    nameLines,
    lineSpacing: spacing,
    sender,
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
        const text = address
          ? placeText(
              formatAddress(address, o.homeCountry),
              rect,
              layout,
              o,
              measure,
              o.boldName && startsWithName(address),
              !!address.members?.length,
            )
          : null;
        return { rect, address, text };
      }),
    });
  }
  return plan;
}

/** Whether the first printed line is the recipient's name (and may be bold). */
export function startsWithName(a: Address): boolean {
  return a.lines?.length ? true : !!a.name.trim();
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
