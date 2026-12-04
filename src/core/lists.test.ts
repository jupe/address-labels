import { describe, expect, it } from "vitest";
import { emptyAddress } from "./address";
import { activeList, addList, duplicateList, newList, normalizeLists, removeList, setSent, updateList } from "./lists";

const addr = (id: string) => emptyAddress({ id, name: id });

describe("recipient lists", () => {
  it("marks and unmarks recipients as sent", () => {
    let l = newList("Joulukortit 2026", [addr("a"), addr("b")]);
    l = setSent(l, ["a", "b"], true, "2026-12-10");
    expect(l.sent).toEqual({ a: "2026-12-10", b: "2026-12-10" });
    l = setSent(l, ["b"], false);
    expect(l.sent).toEqual({ a: "2026-12-10" });
  });

  it("duplicates a list for next year without sent marks or deselections", () => {
    let l = newList("2026", [addr("a"), addr("b")]);
    l = { ...setSent(l, ["a"], true), excluded: ["b"] };
    const next = duplicateList(l, "2027");
    expect(next.id).not.toBe(l.id);
    expect(next.addresses.map((a) => a.id)).toEqual(["a", "b"]);
    expect([next.sent, next.excluded, next.name]).toEqual([{}, [], "2027"]);
  });

  it("forgets sent marks and selections of removed addresses", () => {
    const l = setSent({ ...newList("", [addr("a"), addr("b")]), excluded: ["b"] }, ["a", "b"], true);
    const s = updateList({ lists: [l], activeId: l.id }, { ...l, addresses: [addr("a")] });
    expect(activeList(s).sent).toEqual({ a: expect.any(String) });
    expect(activeList(s).excluded).toEqual([]);
  });

  it("always keeps one list", () => {
    const l = newList("only");
    const s = removeList({ lists: [l], activeId: l.id }, l.id);
    expect(s.lists).toHaveLength(1);
    expect(s.activeId).toBe(s.lists[0].id);
    const two = addList(s, newList("second"));
    expect(activeList(two).name).toBe("second");
  });

  it("rejects malformed stored data", () => {
    expect(normalizeLists(null)).toBeNull();
    expect(normalizeLists({ lists: [] })).toBeNull();
    const s = normalizeLists({
      lists: [{ id: "x", addresses: [addr("a")], sent: { a: "2026-01-01", gone: "2026-01-01" } }],
      activeId: "nope",
    })!;
    expect(s.activeId).toBe("x");
    expect(s.lists[0].sent).toEqual({ a: "2026-01-01" });
  });
});
