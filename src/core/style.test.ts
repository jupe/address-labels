import { describe, expect, it } from "vitest";
import { emptyAddress } from "./address";
import { normalizeOptions, planPages } from "./plan";
import { PRESETS } from "./presets";
import { unzlibSync } from "fflate";
import { createMeasure, renderPdf } from "./pdf";

/** Decompressed content streams of a PDF (jsPDF output as a binary string). */
function pageText(pdf: string): string {
  const out: string[] = [];
  const re = /stream\r?\n/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(pdf))) {
    const start = m.index + m[0].length;
    const end = pdf.indexOf("endstream", start);
    const bytes = Uint8Array.from(pdf.slice(start, end), (c) => c.charCodeAt(0) & 0xff);
    try {
      out.push(new TextDecoder("latin1").decode(unzlibSync(bytes)));
    } catch {
      // not a deflated stream
    }
  }
  return out.join("\n");
}

const sheet = PRESETS.find((p) => p.id === "x2125x-70x36")!;
const measure = createMeasure();
const anna = emptyAddress({
  id: "a",
  name: "Anna Svensson",
  street: "Storgatan 5",
  postalCode: "111 22",
  city: "Stockholm",
  countryCode: "SE",
});
const first = (opts: object, a = anna) => planPages([a], sheet, opts, measure)[0].labels[0].text!;

describe("label styling", () => {
  it("normalizes the style options", () => {
    const o = normalizeOptions({ lineSpacing: 9, boldName: "yes" as never, sender: "  From:\n  Matti   M.  " });
    expect([o.lineSpacing, o.boldName, o.sender]).toEqual([2, false, "From: Matti M."]);
    expect(normalizeOptions().lineSpacing).toBe(1.2);
  });

  it("bolds the name only when there is one", () => {
    expect(first({ boldName: true }).boldFirst).toBe(true);
    expect(first({ boldName: false }).boldFirst).toBe(false);
    expect(first({ boldName: true }, { ...anna, name: "" }).boldFirst).toBe(false);
  });

  it("measures bold text wider", () => {
    expect(measure("Anna Svensson", 12, true)).toBeGreaterThan(measure("Anna Svensson", 12));
  });

  it("spaces lines by the chosen line height", () => {
    const tight = first({ lineSpacing: 1.05 });
    const airy = first({ lineSpacing: 1.5 });
    const gap = (t: typeof tight) => t.baselines[1] - t.baselines[0];
    expect(gap(airy) / airy.fontSize).toBeGreaterThan(gap(tight) / tight.fontSize);
  });

  it("puts a smaller sender line above the address, inside the label", () => {
    const t = first({ sender: "Lähettäjä: Matti Meikäläinen, Esimerkkikatu 1, 00100 Helsinki" });
    expect(t.sender).not.toBeNull();
    expect(t.sender!.fontSize).toBeLessThan(t.fontSize);
    expect(t.sender!.baseline).toBeLessThan(t.baselines[0]);
    const rect = planPages([anna], sheet, {}, measure)[0].labels[0].rect;
    expect(t.sender!.baseline).toBeGreaterThan(rect.y);
    expect(t.baselines.at(-1)!).toBeLessThan(rect.y + rect.height);
  });

  it("shortens a sender line that is too long", () => {
    const t = first({ sender: "x".repeat(200) });
    expect(t.sender!.text.endsWith("…")).toBe(true);
  });

  it("prints the name in the bold face and the sender line into the PDF", () => {
    const text = pageText(renderPdf([anna], sheet, { boldName: true, sender: "From: Matti" }).output());
    // The font selected (Tf) before each line of text.
    const fontOf = (line: string) =>
      text
        .slice(0, text.indexOf(`(${line}) Tj`))
        .match(/\/(F\d+) [\d.]+ Tf/g)!
        .at(-1);
    expect(text).toContain("(From: Matti) Tj");
    expect(fontOf("Anna Svensson")).not.toBe(fontOf("Storgatan 5"));
    const plain = pageText(renderPdf([anna], sheet, { boldName: false }).output());
    const plainFont = (line: string) =>
      plain
        .slice(0, plain.indexOf(`(${line}) Tj`))
        .match(/\/(F\d+) [\d.]+ Tf/g)!
        .at(-1);
    expect(plainFont("Anna Svensson")).toBe(plainFont("Storgatan 5"));
  });
});
