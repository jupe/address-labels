/** Label sheet definitions and geometry. All measures are millimetres. */

export const PAGE_SIZES: Record<string, [number, number]> = {
  A4: [210, 297],
  Letter: [215.9, 279.4],
};

export interface Layout {
  id: string;
  name: string;
  manufacturer?: string;
  /** Product codes incl. compatible ones from other brands (searchable). */
  codes?: string[];
  page: "A4" | "Letter";
  cols: number;
  rows: number;
  labelWidth: number;
  labelHeight: number;
  /** Gaps between labels. */
  hGap?: number;
  vGap?: number;
  /** Omitted → the label grid is centred on the page. */
  marginLeft?: number | null;
  marginTop?: number | null;
  cornerRadius?: number;
  /** Inner margin between label edge and text. */
  padding?: number;
  builtin?: boolean;
}

export interface LabelRect {
  index: number;
  col: number;
  row: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Geometry {
  pageWidth: number;
  pageHeight: number;
  left: number;
  top: number;
  perPage: number;
  labels: LabelRect[];
}

const TOLERANCE = 0.05;
export const DEFAULT_PADDING = 3;

export function pageSize(l: Layout): [number, number] {
  const size = PAGE_SIZES[l.page];
  if (!size) throw new Error(`Unknown page size ${l.page}`);
  return size;
}

export function gridWidth(l: Layout): number {
  return l.cols * l.labelWidth + (l.cols - 1) * (l.hGap ?? 0);
}

export function gridHeight(l: Layout): number {
  return l.rows * l.labelHeight + (l.rows - 1) * (l.vGap ?? 0);
}

export function marginLeft(l: Layout): number {
  return l.marginLeft ?? (pageSize(l)[0] - gridWidth(l)) / 2;
}

export function marginTop(l: Layout): number {
  return l.marginTop ?? (pageSize(l)[1] - gridHeight(l)) / 2;
}

export function perPage(l: Layout): number {
  return l.cols * l.rows;
}

export type LayoutErrorCode =
  | "nameRequired"
  | "colsRange"
  | "rowsRange"
  | "sizePositive"
  | "negative"
  | "unknownPage"
  | "paddingTooLarge"
  | "tooWide"
  | "tooTall"
  | "negativeMargin"
  | "leftOverflow"
  | "topOverflow";

/** A validation problem; `params` are millimetre values for the message. */
export interface LayoutError {
  code: LayoutErrorCode;
  params?: Record<string, number>;
}

/** Returns a list of problems; empty when valid. */
export function validateLayout(l: Layout): LayoutError[] {
  const errors: LayoutError[] = [];
  const num = (v: unknown) => typeof v === "number" && Number.isFinite(v);
  if (!l.name?.trim()) errors.push({ code: "nameRequired" });
  if (!Number.isInteger(l.cols) || l.cols < 1 || l.cols > 20) errors.push({ code: "colsRange" });
  if (!Number.isInteger(l.rows) || l.rows < 1 || l.rows > 40) errors.push({ code: "rowsRange" });
  if (!num(l.labelWidth) || !num(l.labelHeight) || l.labelWidth <= 0 || l.labelHeight <= 0) errors.push({ code: "sizePositive" });
  for (const key of ["hGap", "vGap", "cornerRadius", "padding"] as const) {
    const v = l[key];
    if (v != null && (!num(v) || v < 0)) {
      errors.push({ code: "negative" });
      break;
    }
  }
  if (!PAGE_SIZES[l.page]) errors.push({ code: "unknownPage" });
  if (errors.length) return errors;

  const [pw, ph] = pageSize(l);
  const pad = l.padding ?? DEFAULT_PADDING;
  if (pad * 2 >= Math.min(l.labelWidth, l.labelHeight)) errors.push({ code: "paddingTooLarge" });
  const gw = gridWidth(l);
  const gh = gridHeight(l);
  if (gw > pw + TOLERANCE) errors.push({ code: "tooWide", params: { size: gw, page: pw } });
  if (gh > ph + TOLERANCE) errors.push({ code: "tooTall", params: { size: gh, page: ph } });
  if (errors.length) return errors;
  const left = marginLeft(l);
  const top = marginTop(l);
  if (left < -TOLERANCE || top < -TOLERANCE) errors.push({ code: "negativeMargin" });
  else {
    if (left + gw > pw + TOLERANCE) errors.push({ code: "leftOverflow", params: { margin: left } });
    if (top + gh > ph + TOLERANCE) errors.push({ code: "topOverflow", params: { margin: top } });
  }
  return errors;
}

/** Labels of one page, row by row (left→right, top→bottom). */
export function labelRects(l: Layout): LabelRect[] {
  const left = marginLeft(l);
  const top = marginTop(l);
  const rects: LabelRect[] = [];
  for (let row = 0; row < l.rows; row++) {
    for (let col = 0; col < l.cols; col++) {
      rects.push({
        index: row * l.cols + col,
        col,
        row,
        x: left + col * (l.labelWidth + (l.hGap ?? 0)),
        y: top + row * (l.labelHeight + (l.vGap ?? 0)),
        width: l.labelWidth,
        height: l.labelHeight,
      });
    }
  }
  return rects;
}

export function geometry(l: Layout): Geometry {
  const [pageWidth, pageHeight] = pageSize(l);
  return { pageWidth, pageHeight, left: marginLeft(l), top: marginTop(l), perPage: perPage(l), labels: labelRects(l) };
}

/** Case-insensitive search over name, manufacturer, codes and "WxH" size. */
export function matchesQuery(l: Layout, query: string): boolean {
  const q = query.trim().toLowerCase().replace(/,/g, ".").replace(/\s+/g, "");
  if (!q) return true;
  const size = `${l.labelWidth}x${l.labelHeight}`;
  const hay = [l.name, l.manufacturer ?? "", ...(l.codes ?? []), size, `${l.cols}x${l.rows}`]
    .join("|")
    .toLowerCase()
    .replace(/,/g, ".")
    .replace(/[×\s]/g, (c) => (c === "×" ? "x" : ""));
  return hay.includes(q.replace(/×/g, "x"));
}

export function slugify(text: string): string {
  const slug = text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return (slug || "sheet").slice(0, 48);
}
