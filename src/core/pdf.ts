/** PDF output with jsPDF. Coordinates are millimetres from the top-left. */
import { jsPDF } from "jspdf";
import type { Address } from "./address";
import { labelRects, marginTop, pageSize, type LabelRect, type Layout } from "./layout";
import { normalizeOptions, planPages, PT_TO_MM, type FontFamily, type Measure, type RenderOptions } from "./plan";

/** A TrueType font the user loaded, base64-encoded. */
export interface CustomFont {
  name: string;
  data: string;
}

const CUSTOM_FAMILY = "userfont";
let customFont: CustomFont | null = null;
const measures = new Map<FontFamily, Measure>();

/** Make the user's font available to the PDF and to measuring (null removes it). */
export function setCustomFont(font: CustomFont | null) {
  customFont = font;
  measures.delete("custom");
}

/**
 * Select the font on a document. Returns true when the font is Unicode
 * (custom TrueType), false for the built-in WinAnsi fonts.
 */
function applyFont(doc: jsPDF, family: FontFamily): boolean {
  if (family === "custom" && customFont) {
    doc.addFileToVFS("userfont.ttf", customFont.data);
    doc.addFont("userfont.ttf", CUSTOM_FAMILY, "normal");
    doc.setFont(CUSTOM_FAMILY, "normal");
    return true;
  }
  doc.setFont(family === "custom" ? "helvetica" : family, "normal");
  return false;
}

/**
 * Switch between regular and bold. The built-in fonts have real bold faces;
 * a user's own font has only the one face it was loaded with.
 */
function setWeight(doc: jsPDF, family: FontFamily, bold: boolean) {
  if (family === "custom" && customFont) doc.setFont(CUSTOM_FAMILY, "normal");
  else doc.setFont(family === "custom" ? "helvetica" : family, bold ? "bold" : "normal");
}

export type FontCheck = "ok" | "notTrueType" | "unreadable";

/** Check that bytes are a TrueType font jsPDF can embed. */
export function checkFont(bytes: Uint8Array): FontCheck {
  const tag = String.fromCharCode(...bytes.slice(0, 4));
  const trueType = (bytes[0] === 0 && bytes[1] === 1 && bytes[2] === 0 && bytes[3] === 0) || tag === "true";
  if (!trueType) return tag === "OTTO" || tag === "wOFF" || tag === "wOF2" ? "notTrueType" : "unreadable";
  try {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    doc.addFileToVFS("check.ttf", bytesToBase64(bytes));
    doc.addFont("check.ttf", "check", "normal");
    doc.setFont("check", "normal");
    const w = doc.getStringUnitWidth("Ag 0123");
    doc.text("Ag", 10, 10);
    doc.output("arraybuffer");
    return Number.isFinite(w) && w > 0 ? "ok" : "unreadable";
  } catch {
    return "unreadable";
  }
}

export function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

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
export function createMeasure(family: FontFamily = "helvetica"): Measure {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const unicode = applyFont(doc, family);
  const cache = new Map<string, number>();
  return (text, sizePt, bold = false) => {
    const t = unicode ? text : toPrintable(text);
    const key = (bold ? "b\u0000" : "r\u0000") + t;
    let unit = cache.get(key);
    if (unit === undefined) {
      setWeight(doc, family, bold);
      unit = doc.getStringUnitWidth(t);
      cache.set(key, unit);
    }
    return unit * sizePt * PT_TO_MM;
  };
}

export function measure(family: FontFamily = "helvetica"): Measure {
  let m = measures.get(family);
  if (!m) measures.set(family, (m = createMeasure(family)));
  return m;
}

function newDoc(layout: Layout, title: string): jsPDF {
  const [w, h] = pageSize(layout);
  const doc = new jsPDF({ unit: "mm", format: [w, h], orientation: w > h ? "landscape" : "portrait", compress: true });
  doc.setProperties({ title, creator: "address-labels" });
  doc.setFont("helvetica", "normal");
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
  const unicode = applyFont(doc, o.fontFamily);
  const prep = unicode ? (s: string) => s : toPrintable;
  const pages = planPages(addresses, layout, o, measure(o.fontFamily));
  pages.forEach((page, p) => {
    if (p > 0) doc.addPage();
    doc.setTextColor(0);
    for (const label of page.labels) {
      if (o.outline) drawOutline(doc, label.rect, layout, o.offsetX, o.offsetY);
      const t = label.text;
      if (!t) continue;
      if (t.sender) {
        setWeight(doc, o.fontFamily, false);
        doc.setTextColor(70);
        doc.setFontSize(t.sender.fontSize);
        doc.text(prep(t.sender.text), t.sender.x, t.sender.baseline);
        doc.setTextColor(0);
      }
      doc.setFontSize(t.fontSize);
      t.lines.forEach((line, i) => {
        setWeight(doc, o.fontFamily, t.boldFirst && i < t.nameLines);
        doc.text(prep(line), t.xs[i], t.baselines[i]);
      });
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
