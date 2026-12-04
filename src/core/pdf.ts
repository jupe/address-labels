/** PDF output with jsPDF. Coordinates are millimetres from the top-left. */
import { jsPDF } from "jspdf";
import type { Address } from "./address";
import { labelRects, marginTop, pageSize, type LabelRect, type Layout } from "./layout";
import { normalizeOptions, planPages, PT_TO_MM, type Measure, type RenderOptions } from "./plan";

const FONT = "helvetica";

/**
 * jsPDF's built-in fonts use WinAnsi encoding, which covers Finnish, Swedish
 * and most Western European letters. Anything else is transliterated
 * (Ł→L, ő→o, …) so it never prints as garbage.
 */
const WIN_ANSI_EXTRA = new Set("€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ");
const TRANSLIT: Record<string, string> = { ł: "l", Ł: "L", đ: "d", Đ: "D", ı: "i" };

export function isWinAnsi(ch: string): boolean {
  const c = ch.codePointAt(0)!;
  return (c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0xff) || WIN_ANSI_EXTRA.has(ch);
}

export function toPrintable(text: string): string {
  let out = "";
  for (const ch of text) {
    if (isWinAnsi(ch)) out += ch;
    else if (TRANSLIT[ch]) out += TRANSLIT[ch];
    else {
      const base = ch.normalize("NFKD").replace(/[̀-ͯ]/g, "");
      out += [...base].every(isWinAnsi) && base ? base : "?";
    }
  }
  return out;
}

/** Text width in mm with jsPDF's own metrics (shared with the preview). */
export function createMeasure(): Measure {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  doc.setFont(FONT, "normal");
  const cache = new Map<string, number>();
  return (text, sizePt) => {
    const t = toPrintable(text);
    let unit = cache.get(t);
    if (unit === undefined) {
      unit = doc.getStringUnitWidth(t);
      cache.set(t, unit);
    }
    return unit * sizePt * PT_TO_MM;
  };
}

let sharedMeasure: Measure | null = null;
export function measure(): Measure {
  return (sharedMeasure ??= createMeasure());
}

function newDoc(layout: Layout, title: string): jsPDF {
  const [w, h] = pageSize(layout);
  const doc = new jsPDF({ unit: "mm", format: [w, h], orientation: w > h ? "landscape" : "portrait", compress: true });
  doc.setProperties({ title, creator: "postaddrprinter" });
  doc.setFont(FONT, "normal");
  return doc;
}

function drawOutline(doc: jsPDF, r: LabelRect, layout: Layout, ox: number, oy: number) {
  doc.setDrawColor(150);
  doc.setLineWidth(0.1);
  const radius = layout.cornerRadius ?? 0;
  if (radius > 0) doc.roundedRect(r.x + ox, r.y + oy, r.width, r.height, radius, radius, "S");
  else doc.rect(r.x + ox, r.y + oy, r.width, r.height, "S");
}

export function renderPdf(addresses: Address[], layout: Layout, options: Partial<RenderOptions> = {}, title = "Address labels"): jsPDF {
  const o = normalizeOptions(options);
  const doc = newDoc(layout, title);
  const pages = planPages(addresses, layout, o, measure());
  pages.forEach((page, p) => {
    if (p > 0) doc.addPage();
    doc.setTextColor(0);
    for (const label of page.labels) {
      if (o.outline) drawOutline(doc, label.rect, layout, o.offsetX, o.offsetY);
      const t = label.text;
      if (!t) continue;
      doc.setFontSize(t.fontSize);
      t.lines.forEach((line, i) => doc.text(toPrintable(line), t.xs[i], t.baselines[i]));
    }
  });
  return doc;
}

/**
 * Outlines, centre marks and numbers for every label. Print on plain paper
 * and hold it against a label sheet to check alignment.
 */
export function renderCalibrationPdf(
  layout: Layout,
  options: Partial<RenderOptions> = {},
  /** Footer text, e.g. "… · print at 100 %" (localized by the caller). */
  caption?: string,
): jsPDF {
  const o = normalizeOptions(options);
  const doc = newDoc(layout, `Calibration – ${layout.name}`);
  const [w, h] = pageSize(layout);
  for (const r of labelRects(layout)) {
    drawOutline(doc, r, layout, o.offsetX, o.offsetY);
    const cx = r.x + r.width / 2 + o.offsetX;
    const cy = r.y + r.height / 2 + o.offsetY;
    doc.setDrawColor(80);
    doc.line(cx - 3, cy, cx + 3, cy);
    doc.line(cx, cy - 3, cx, cy + 3);
    doc.setFontSize(7);
    doc.setTextColor(90);
    doc.text(String(r.index + 1), r.x + o.offsetX + 1.5, r.y + o.offsetY + 3.5);
  }
  // Page centre lines, short ticks at the edges.
  doc.setDrawColor(180);
  doc.line(w / 2, 0, w / 2, 5);
  doc.line(w / 2, h - 5, w / 2, h);
  doc.line(0, h / 2, 5, h / 2);
  doc.line(w - 5, h / 2, w, h / 2);
  doc.setFontSize(6.5);
  doc.setTextColor(110);
  const fmt = (n: number) => `${n >= 0 ? "+" : ""}${n.toFixed(1)}`;
  doc.text(
    toPrintable(caption ?? `${layout.name} · ${layout.cols}×${layout.rows} · X ${fmt(o.offsetX)} mm, Y ${fmt(o.offsetY)} mm · 100 %`),
    w / 2,
    Math.max(2.5, Math.min(marginTop(layout) / 2 + 1, 8)),
    { align: "center" },
  );
  return doc;
}

export function pdfBlob(doc: jsPDF): Blob {
  return doc.output("blob");
}
