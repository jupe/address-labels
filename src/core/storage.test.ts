import { beforeEach, describe, expect, it } from "vitest";
import type { Layout } from "./layout";
import * as S from "./storage";

function fakeStore() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    m,
  };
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
    st.setItem("address-labels:settings", "{not json");
    expect(S.loadSettings().options.fontSize).toBe(12);
  });

  it("moves settings saved with the old 11 pt default to 12 pt, keeping deliberate choices", () => {
    st.setItem("address-labels:settings", JSON.stringify({ options: { fontSize: 11 } }));
    expect(S.loadSettings().options.fontSize).toBe(12);
    st.setItem("address-labels:settings", JSON.stringify({ options: { fontSize: 10 } }));
    expect(S.loadSettings().options.fontSize).toBe(10);
    st.setItem("address-labels:settings", JSON.stringify({ options: { fontSize: 11, fontFamily: "times" } }));
    expect(S.loadSettings().options.fontSize).toBe(11);
  });

  it("moves data saved under the old project name", () => {
    st.setItem("postaddrprinter:list", JSON.stringify({ addresses: [], excluded: ["x"] }));
    st.setItem("postaddrprinter:settings", JSON.stringify({ layoutId: "oma" }));
    st.setItem("address-labels:settings", JSON.stringify({ layoutId: "avery-l7160" }));
    S.migrateLegacyKeys();
    expect(st.getItem("postaddrprinter:list")).toBeNull();
    expect(JSON.parse(st.getItem("address-labels:list")!).excluded).toEqual(["x"]);
    // Newer data wins over the legacy copy.
    expect(S.loadSettings().layoutId).toBe("avery-l7160");
  });

  it("stores the user's font and deletes it with everything else", () => {
    expect(S.loadCustomFont()).toBeNull();
    expect(S.saveCustomFont({ name: "Oma", data: "AAEAAA==" })).toBe(true);
    expect(S.loadCustomFont()).toEqual({ name: "Oma", data: "AAEAAA==" });
    S.clearAll();
    expect(S.loadCustomFont()).toBeNull();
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
    expect([s.options.homeCountry, s.layoutId, s.lang, s.privacyAck, s.stamps.zones.domestic.perItem]).toEqual([
      "DE",
      "avery-l7160",
      null,
      false,
      1,
    ]);
    S.saveSettings({ ...s, privacyAck: true });
    S.saveLists(S.loadLists());
    expect(st.m.size).toBe(2);
    S.clearAll();
    expect(st.m.size).toBe(0);
  });

  it("drops invalid stored sheets", () => {
    st.setItem("address-labels:layouts", JSON.stringify([{ ...custom, labelWidth: 500 }]));
    expect(S.loadCustomLayouts()).toEqual([]);
  });

  it("imports exported sheets and rejects clashes with presets", () => {
    const json = S.exportLayouts([custom, { ...custom, id: "avery-l7160" }]);
    const r = S.importLayouts(json);
    expect(r.layouts.map((l) => l.id)).toEqual(["oma"]);
    expect(r.rejected).toBe(1);
  });
});

describe("lists storage", () => {
  it("turns the single list of earlier versions into the first named list", () => {
    const st = new Map<string, string>();
    S.useStore({ getItem: (k) => st.get(k) ?? null, setItem: (k, v) => void st.set(k, v), removeItem: (k) => void st.delete(k) });
    st.set("address-labels:list", JSON.stringify({ addresses: [{ id: "a", name: "A" }], excluded: ["a"] }));
    const s = S.loadLists();
    expect(s.lists).toHaveLength(1);
    expect(s.lists[0].addresses.map((a) => a.id)).toEqual(["a"]);
    expect(s.lists[0].excluded).toEqual(["a"]);
    S.saveLists(s);
    expect(st.has("address-labels:list")).toBe(false);
    expect(S.loadLists().activeId).toBe(s.activeId);
  });

  it("backs up everything and restores it into an empty browser", () => {
    S.saveSettings({ ...S.loadSettings(), layoutId: "oma" });
    S.saveCustomLayouts([custom]);
    const lists = S.loadLists();
    lists.lists[0].name = "Joulu";
    lists.lists[0].addresses = [{ id: "a", name: "Matti" } as never];
    S.saveLists(lists);
    S.saveCustomFont({ name: "Oma.ttf", data: "AAEC" });
    const json = JSON.stringify(S.exportBackup());

    S.useStore(fakeStore());
    const b = S.parseBackup(json);
    expect(S.summarizeBackup(b)).toMatchObject({ lists: 1, addresses: 1, layouts: 1, font: true });
    expect(S.restoreBackup(b, "replace")).toBe(true);
    expect(S.loadSettings().layoutId).toBe("oma");
    expect(S.loadCustomLayouts().map((l) => l.id)).toEqual(["oma"]);
    expect(S.loadLists().lists[0].name).toBe("Joulu");
    expect(S.loadCustomFont()?.name).toBe("Oma.ttf");
  });

  it("merges lists from a backup, keeping the newer copy of a list", () => {
    const lists = S.loadLists();
    lists.lists[0] = { ...lists.lists[0], name: "Joulu", updated: "2026-12-01T00:00:00Z", addresses: [{ id: "a" } as never] };
    S.saveLists(lists);
    const backup = S.parseBackup(JSON.stringify(S.exportBackup()));
    backup.lists.lists[0] = { ...backup.lists.lists[0], name: "Joulu (uudempi)", updated: "2026-12-05T00:00:00Z" };
    backup.lists.lists.push({ ...backup.lists.lists[0], id: "list-other", name: "Häät" });
    S.saveSettings({ ...S.loadSettings(), layoutId: "mine" });
    expect(S.restoreBackup(backup, "merge")).toBe(true);
    expect(S.loadLists().lists.map((l) => l.name)).toEqual(["Joulu (uudempi)", "Häät"]);
    expect(S.loadSettings().layoutId).toBe("mine");
  });

  it("rejects files that are not backups", () => {
    expect(() => S.parseBackup("{}")).toThrow("backup.invalid");
    expect(() => S.parseBackup("not json")).toThrow("backup.invalid");
    expect(() => S.parseBackup(JSON.stringify({ format: "address-labels-backup", version: 2, lists: {} }))).toThrow("backup.invalid");
  });
});
