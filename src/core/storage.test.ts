import { beforeEach, describe, expect, it } from "vitest";
import type { Layout } from "./layout";
import * as S from "./storage";

function fakeStore() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m };
}

const custom: Layout = { id: "oma", name: "Oma", page: "A4", cols: 2, rows: 5, labelWidth: 100, labelHeight: 50 };

describe("storage", () => {
  let st: ReturnType<typeof fakeStore>;
  beforeEach(() => {
    st = fakeStore();
    S.useStore(st);
  });

  it("returns defaults when empty or corrupt", () => {
    expect(S.loadSettings().layoutId).toBe("x2125x-70x36");
    st.setItem("postaddrprinter:settings", "{not json");
    expect(S.loadSettings().options.fontSize).toBe(11);
  });

  it("round-trips settings and custom sheets", () => {
    const s = S.loadSettings();
    S.saveSettings({ ...s, layoutId: "oma", labelIds: ["contactGroups/1"] });
    S.saveCustomLayouts([{ ...custom, builtin: true }]);
    expect(S.loadSettings().labelIds).toEqual(["contactGroups/1"]);
    expect(S.loadCustomLayouts()).toEqual([{ ...custom, builtin: false }]);
    expect(S.allLayouts().at(-1)!.id).toBe("oma");
  });

  it("uses locale defaults and clears everything", () => {
    const s = S.loadSettings({ homeCountry: "DE", currency: "EUR", layoutId: "avery-l7160" });
    expect([s.options.homeCountry, s.layoutId, s.lang, s.privacyAck, s.stamps.zones.domestic.perItem]).toEqual(["DE", "avery-l7160", null, false, 1]);
    S.saveSettings({ ...s, privacyAck: true });
    S.saveList({ addresses: [], excluded: [] });
    expect(st.m.size).toBe(2);
    S.clearAll();
    expect(st.m.size).toBe(0);
  });

  it("drops invalid stored sheets", () => {
    st.setItem("postaddrprinter:layouts", JSON.stringify([{ ...custom, labelWidth: 500 }]));
    expect(S.loadCustomLayouts()).toEqual([]);
  });

  it("imports exported sheets and rejects clashes with presets", () => {
    const json = S.exportLayouts([custom, { ...custom, id: "avery-l7160" }]);
    const r = S.importLayouts(json);
    expect(r.layouts.map((l) => l.id)).toEqual(["oma"]);
    expect(r.rejected).toBe(1);
  });
});
