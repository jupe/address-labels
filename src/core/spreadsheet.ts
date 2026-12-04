/**
 * Minimal readers for spreadsheet files: CSV/TSV/TXT, Excel .xlsx and
 * OpenDocument .ods. Only the first sheet's cell text is read.
 */
import { strFromU8, unzipSync } from "fflate";
import { parseCsv } from "./csv";
import { AppError } from "./errors";

export type Rows = string[][];

const MAX_ROWS = 20_000;
const MAX_COLS = 64;

export function decodeXml(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e: string) => {
    const k = e.toLowerCase();
    if (k === "amp") return "&";
    if (k === "lt") return "<";
    if (k === "gt") return ">";
    if (k === "quot") return '"';
    if (k === "apos") return "'";
    const code = k.startsWith("#x") ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10);
    return Number.isFinite(code) ? String.fromCodePoint(code) : "";
  });
}

const attr = (attrs: string, name: string) => new RegExp(`\\b${name}="([^"]*)"`).exec(attrs)?.[1];

function colIndex(ref: string): number {
  const letters = /^[A-Z]+/i.exec(ref)?.[0].toUpperCase() ?? "A";
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

function trimRows(rows: Rows): Rows {
  const out = rows.map((r) => {
    let end = r.length;
    while (end > 0 && !r[end - 1]?.trim()) end--;
    return r.slice(0, end).map((c) => c ?? "");
  });
  return out.filter((r) => r.some((c) => c.trim()));
}

function unzip(bytes: Uint8Array): Record<string, Uint8Array> {
  try {
    return unzipSync(bytes);
  } catch {
    throw new AppError("import.unreadable");
  }
}

// ---- Excel (.xlsx) ------------------------------------------------------

export function readXlsx(bytes: Uint8Array): Rows {
  const files = unzip(bytes);
  const text = (path: string) => (files[path] ? strFromU8(files[path]) : "");

  const shared: string[] = [];
  for (const m of text("xl/sharedStrings.xml").matchAll(/<si>([\s\S]*?)<\/si>/g)) {
    shared.push([...m[1].matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((t) => decodeXml(t[1])).join(""));
  }

  // First sheet in workbook order → its file via the relationships.
  let sheetPath = "xl/worksheets/sheet1.xml";
  const firstSheet = /<sheet\b([^>]*)\/?>/.exec(text("xl/workbook.xml"));
  const rid = firstSheet && attr(firstSheet[1], "r:id");
  if (rid) {
    const rel = [...text("xl/_rels/workbook.xml.rels").matchAll(/<Relationship\b([^>]*)\/?>/g)].find((r) => attr(r[1], "Id") === rid);
    const target = rel && attr(rel[1], "Target");
    if (target) sheetPath = target.startsWith("/") ? target.slice(1) : `xl/${target.replace(/^\.\//, "")}`;
  }
  const sheet = text(sheetPath);
  if (!sheet) throw new AppError("import.unreadable");

  const rows: Rows = [];
  for (const rm of sheet.matchAll(/<row\b([^>]*)>([\s\S]*?)<\/row>/g)) {
    const r = Number(attr(rm[1], "r") ?? rows.length + 1) - 1;
    if (r >= MAX_ROWS) break;
    const row: string[] = [];
    for (const cm of rm[2].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = attr(cm[1], "r");
      const c = ref ? colIndex(ref) : row.length;
      if (c >= MAX_COLS) continue;
      const type = attr(cm[1], "t");
      const body = cm[2] ?? "";
      let value = "";
      if (type === "inlineStr") value = [...body.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((t) => decodeXml(t[1])).join("");
      else {
        const v = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1] ?? "";
        value = type === "s" ? (shared[Number(v)] ?? "") : type === "b" ? (v === "1" ? "TRUE" : "FALSE") : decodeXml(v);
      }
      row[c] = value;
    }
    rows[r] = Array.from(row, (x) => x ?? "");
  }
  return trimRows(Array.from(rows, (x) => x ?? []));
}

// ---- OpenDocument (.ods) ------------------------------------------------

function odsCellText(body: string): string {
  const paragraphs = [...body.matchAll(/<text:p\b[^>]*?(?:\/>|>([\s\S]*?)<\/text:p>)/g)].map((p) =>
    decodeXml(
      (p[1] ?? "")
        .replace(/<text:s\b([^>]*)\/>/g, (_, a: string) => " ".repeat(Number(attr(a, "text:c") ?? 1)))
        .replace(/<text:line-break\s*\/>/g, "\n")
        .replace(/<text:tab\s*\/>/g, "\t")
        .replace(/<[^>]+>/g, ""),
    ),
  );
  return paragraphs.join("\n");
}

export function readOds(bytes: Uint8Array): Rows {
  const files = unzip(bytes);
  const content = files["content.xml"] ? strFromU8(files["content.xml"]) : "";
  const table = /<table:table\b[^>]*>([\s\S]*?)<\/table:table>/.exec(content)?.[1];
  if (!table) throw new AppError("import.unreadable");
  const rows: Rows = [];
  for (const rm of table.matchAll(/<table:table-row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/table:table-row>)/g)) {
    const row: string[] = [];
    for (const cm of (rm[2] ?? "").matchAll(
      /<table:(?:covered-)?table-cell\b([^>]*?)(?:\/>|>([\s\S]*?)<\/table:(?:covered-)?table-cell>)/g,
    )) {
      const value = cm[2] ? odsCellText(cm[2]) : "";
      // Trailing empty cells are often "repeated" 1000+ times; only expand real values.
      const repeat = value
        ? Math.min(Number(attr(cm[1], "table:number-columns-repeated") ?? 1), MAX_COLS)
        : Number(attr(cm[1], "table:number-columns-repeated") ?? 1);
      for (let i = 0; i < repeat && row.length < MAX_COLS; i++) row.push(value);
    }
    const repeatRows = row.some((c) => c.trim()) ? Math.min(Number(attr(rm[1], "table:number-rows-repeated") ?? 1), 1000) : 1;
    for (let i = 0; i < repeatRows; i++) rows.push([...row]);
    if (rows.length >= MAX_ROWS) break;
  }
  return trimRows(rows);
}

// ---- dispatcher ---------------------------------------------------------

export async function readSpreadsheet(file: File): Promise<Rows> {
  const name = file.name.toLowerCase();
  const ext = name.slice(name.lastIndexOf(".") + 1);
  if (ext === "xls") throw new AppError("import.legacyXls");
  if (ext === "xlsx" || ext === "xlsm") return readXlsx(new Uint8Array(await file.arrayBuffer()));
  if (ext === "ods") return readOds(new Uint8Array(await file.arrayBuffer()));
  if (["csv", "tsv", "txt", "tab"].includes(ext) || file.type.startsWith("text/")) return trimRows(parseCsv(await readText(file)));
  throw new AppError("import.unsupported", ext);
}

/** UTF-8, falling back to Windows-1252 (old Excel CSV exports) when the text is not valid UTF-8. */
export async function readText(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buf);
  } catch {
    return new TextDecoder("windows-1252").decode(buf);
  }
}
