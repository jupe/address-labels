import { describe, expect, it } from "vitest";
import { emptyAddress, formatAddress, type Address } from "./address";
import {
  addressKey,
  combineHousehold,
  combineNames,
  dismissSuggestion,
  findSuggestions,
  hiddenIds,
  householdNames,
  keepOne,
  separateHousehold,
} from "./households";
import { duplicateList, newList } from "./lists";

const at = (id: string, name: string, street: string, postalCode = "33100", city = "Tampere", extra: Partial<Address> = {}) =>
  emptyAddress({ id, name, street, postalCode, city, ...extra });

const liisa = at("g1", "Liisa Virtanen", "Koivukuja 7");
const pekka = at("g2", "Pekka Virtanen", "Koivukuja 7.");
const aino = at("f1", "Aino Laine", "KOIVUKUJA 7");
const matti = at("g3", "Matti Meikäläinen", "Esimerkkikatu 1 A 2", "00100", "Helsinki");
const mattiFile = at("vcard-x", "Meikäläinen Matti", "Esimerkkikatu 1 A 2", "00100", "Helsinki", { source: "file" });
const mattiOld = at("m1", "Matti Meikäläinen", "Vanhatie 3", "00200", "Helsinki");

describe("findSuggestions", () => {
  it("finds households (same address, different people) ignoring case and punctuation", () => {
    expect(addressKey(liisa, "FI")).toBe(addressKey(pekka, "FI"));
    const s = findSuggestions([liisa, matti, pekka, aino], "FI");
    expect(s).toEqual([{ kind: "household", ids: ["g1", "g2", "f1"], key: "household:f1,g1,g2", sameAddress: true }]);
  });

  it("finds duplicates by name in any word order, and tells whether the addresses match", () => {
    const s = findSuggestions([matti, mattiFile, mattiOld], "FI");
    expect(s).toHaveLength(1);
    expect(s[0]).toMatchObject({ kind: "duplicate", ids: ["g3", "vcard-x", "m1"], sameAddress: false });
    expect(findSuggestions([matti, mattiFile], "FI")[0]).toMatchObject({ kind: "duplicate", sameAddress: true });
  });

  it("does not suggest a household for duplicates of one person", () => {
    expect(findSuggestions([matti, mattiFile], "FI").map((s) => s.kind)).toEqual(["duplicate"]);
  });

  it("skips dismissed suggestions", () => {
    const [s] = findSuggestions([liisa, pekka], "FI");
    expect(findSuggestions([liisa, pekka], "FI", [s.key])).toEqual([]);
  });
});

describe("combineNames", () => {
  it("writes a shared last name once", () => {
    expect(combineNames(["Liisa Virtanen", "Pekka Virtanen"], "ja")).toBe("Liisa ja Pekka Virtanen");
    expect(combineNames(["Liisa Virtanen", "Pekka Virtanen", "Aino Virtanen"], "and")).toBe("Liisa, Pekka and Aino Virtanen");
    expect(combineNames(["Anna Maria Silva", "João Silva"], "e")).toBe("Anna Maria e João Silva");
  });
  it("lists full names otherwise", () => {
    expect(combineNames(["Liisa Virtanen", "Aino Laine"], "ja")).toBe("Liisa Virtanen ja Aino Laine");
    expect(combineNames(["Mummo", "Ukki"], "ja")).toBe("Mummo ja Ukki");
  });
});

describe("combine and separate a household", () => {
  const base = () => ({ ...newList("Joulu", [liisa, matti, pekka]), excluded: [], sent: { g1: "2026-12-01", g2: "2026-12-03" } });

  it("replaces the people with one label at the first one's place and can split it again", () => {
    const l = base();
    const name = combineNames(householdNames([liisa, pekka]), "ja");
    const c = combineHousehold(l, ["g1", "g2"], name);
    expect(c.addresses.map((a) => a.name)).toEqual(["Liisa ja Pekka Virtanen", "Matti Meikäläinen"]);
    const label = c.addresses[0];
    expect(formatAddress(label, "FI")).toEqual(["Liisa ja Pekka Virtanen", "Koivukuja 7", "33100 TAMPERE"]);
    expect(label.members?.map((m) => m.id)).toEqual(["g1", "g2"]);
    expect(c.sent).toEqual({ [label.id]: "2026-12-03" });
    expect(hiddenIds(c)).toEqual(new Set(["g1", "g2"]));

    const s = separateHousehold(c, label.id);
    expect(s.addresses.map((a) => a.id)).toEqual(["g1", "g2", "g3"]);
    expect(s.sent).toEqual({ g1: "2026-12-03", g2: "2026-12-03" });
    // Not suggested again right after splitting.
    expect(findSuggestions(s.addresses, "FI", s.dismissed)).toEqual([]);
  });

  it("adds a person to an existing household label", () => {
    const c = combineHousehold(base(), ["g1", "g2"], "Liisa ja Pekka Virtanen");
    const l = { ...c, addresses: [...c.addresses, aino] };
    const [s] = findSuggestions(l.addresses, "FI");
    expect(s.kind).toBe("household");
    const names = householdNames(l.addresses.filter((a) => s.ids.includes(a.id)));
    expect(names).toEqual(["Liisa Virtanen", "Pekka Virtanen", "Aino Laine"]);
    const c2 = combineHousehold(l, s.ids, combineNames(names, "ja"));
    expect(c2.addresses[0].name).toBe("Liisa Virtanen, Pekka Virtanen ja Aino Laine");
    expect(c2.addresses[0].members?.map((m) => m.id)).toEqual(["g1", "g2", "f1"]);
    expect(c2.sent).toEqual({});
  });
});

describe("duplicates", () => {
  it("keeps one, carries the sent mark and remembers the removed ids", () => {
    const l = { ...newList("", [matti, mattiFile]), sent: { "vcard-x": "2026-12-02" } };
    const k = keepOne(l, "g3", ["g3", "vcard-x"]);
    expect(k.addresses.map((a) => a.id)).toEqual(["g3"]);
    expect(k.sent).toEqual({ g3: "2026-12-02" });
    expect(hiddenIds(k)).toEqual(new Set(["vcard-x"]));
  });

  it("remembers 'keep separate' and carries it to next year's list", () => {
    const l = newList("", [matti, mattiOld]);
    const [s] = findSuggestions(l.addresses, "FI");
    const d = dismissSuggestion(l, s.key);
    expect(findSuggestions(d.addresses, "FI", d.dismissed)).toEqual([]);
    expect(duplicateList(d, "2027").dismissed).toEqual([s.key]);
  });
});
