import { describe, expect, it } from "vitest";
import { base64ToBytes, bytesToBase64, checkFont, createMeasure, renderPdf } from "./pdf";
import { DEFAULT_OPTIONS, normalizeOptions } from "./plan";
import { PRESETS } from "./presets";
import { emptyAddress } from "./address";

describe("label fonts", () => {
  it("defaults to 12 pt Helvetica and rejects unknown families", () => {
    expect(DEFAULT_OPTIONS.fontSize).toBe(12);
    expect(normalizeOptions().fontFamily).toBe("helvetica");
    expect(normalizeOptions({ fontFamily: "comic" as never }).fontFamily).toBe("helvetica");
    expect(normalizeOptions({ fontFamily: "times" }).fontFamily).toBe("times");
  });

  it("measures each built-in font with its own metrics", () => {
    const text = "Illi Iivonen";
    const w = (f: "helvetica" | "times" | "courier") => createMeasure(f)(text, 12);
    // Courier is monospaced: narrow letters take as much room as wide ones.
    expect(w("courier")).toBeGreaterThan(w("helvetica"));
    expect(w("times")).not.toBeCloseTo(w("helvetica"), 3);
  });

  it("renders a PDF with every built-in font", () => {
    const a = [emptyAddress({ id: "1", name: "Matti Meikäläinen", street: "Esimerkkikatu 1", postalCode: "00100", city: "Helsinki" })];
    for (const fontFamily of ["helvetica", "times", "courier"] as const) {
      const out = renderPdf(a, PRESETS[0], { fontFamily }).output();
      expect(out).toContain(`/BaseFont /${fontFamily === "helvetica" ? "Helvetica" : fontFamily === "times" ? "Times-Roman" : "Courier"}`);
    }
  });

  it("only accepts TrueType files", () => {
    expect(checkFont(new TextEncoder().encode("OTTO...."))).toBe("notTrueType");
    expect(checkFont(new TextEncoder().encode("wOF2...."))).toBe("notTrueType");
    expect(checkFont(new TextEncoder().encode("hello world"))).toBe("unreadable");
    expect(checkFont(new Uint8Array([0, 1, 0, 0, 1, 2, 3]))).toBe("unreadable");
  });

  it("round-trips base64", () => {
    const bytes = new Uint8Array(100_000).map((_, i) => (i * 7) % 256);
    expect([...base64ToBytes(bytesToBase64(bytes))]).toEqual([...bytes]);
  });
});
