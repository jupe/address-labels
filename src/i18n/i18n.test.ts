import { describe, expect, it } from "vitest";
import { en } from "./en";
import { DICTIONARIES, detectLang, makeI18n, makeT } from "./index";

describe("dictionaries", () => {
  const keys = Object.keys(en).sort();
  const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  const forms = (m: unknown) => (typeof m === "string" ? [m] : Object.values(m as object));

  for (const [lang, dict] of Object.entries(DICTIONARIES)) {
    it(`${lang} has exactly the reference keys and the same placeholders`, () => {
      expect(Object.keys(dict).sort()).toEqual(keys);
      for (const key of keys) {
        const ref = new Set(forms(en[key as keyof typeof en]).flatMap(placeholders));
        for (const form of forms(dict[key as keyof typeof dict])) {
          for (const p of placeholders(form)) expect(ref.has(p), `${lang}.${key} uses unknown {${p}}`).toBe(true);
        }
        expect(typeof dict[key as keyof typeof dict], `${lang}.${key} plural shape`).toBe(typeof en[key as keyof typeof en]);
      }
    });
  }
});

describe("detectLang", () => {
  it("picks the first supported browser language", () => {
    expect(detectLang(["sv-SE", "de-AT", "en"])).toBe("de");
    expect(detectLang(["pt-BR"])).toBe("pt");
    expect(detectLang(["ja"])).toBe("en");
  });
});

describe("t", () => {
  it("interpolates and pluralises", () => {
    const t = makeT("fi");
    expect(t("stamps.need", { n: 1 })).toBe("Tarvitset 1 postimerkin");
    expect(t("stamps.need", { n: 5 })).toBe("Tarvitset 5 postimerkkiä");
    expect(makeT("de")("list.selected", { selected: 2, total: 3 })).toBe("2 / 3 ausgewählt");
  });

  it("formats numbers and money by locale", () => {
    expect(makeI18n("fi", () => {}).num(63.5)).toBe("63,5");
    expect(makeI18n("en", () => {}).num(63.5)).toBe("63.5");
    expect(makeI18n("de", () => {}).money(19.5, "EUR")).toMatch(/19,50\s€/);
  });
});
