/**
 * Households and duplicates on a recipient list.
 *
 * - Household: different people at the same address. They can share one
 *   label ("Liisa ja Pekka Virtanen"), which saves labels and stamps. The
 *   combined label keeps the people it was made from, so it can be split again.
 * - Duplicate: the same name more than once, e.g. from Google and a vCard
 *   file. The user keeps one.
 */
import { formatAddress, newId, type Address } from "./address";
import type { RecipientList } from "./lists";

export type SuggestionKind = "household" | "duplicate";

export interface Suggestion {
  kind: SuggestionKind;
  /** Addresses involved, in list order. */
  ids: string[];
  /** Stable key for "keep separate". */
  key: string;
  /** Duplicates only: all at the same address. */
  sameAddress: boolean;
}

const fold = (s: string) =>
  s
    .normalize("NFKC")
    .toUpperCase()
    .replace(/[.,;:'"()/\\-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** The printed address without the name line, normalized; "" when there is no address. */
export function addressKey(a: Address, home: string): string {
  const lines = formatAddress(a, home).slice(1).map(fold).filter(Boolean);
  return lines.length ? lines.join("|") : "";
}

/** Name as a set of words, so "Meikäläinen Matti" equals "Matti Meikäläinen". */
export function nameKey(name: string): string {
  return fold(name).split(" ").filter(Boolean).sort().join(" ");
}

const keyOf = (kind: SuggestionKind, ids: string[]) => `${kind}:${[...ids].sort().join(",")}`;

export function findSuggestions(addresses: Address[], home: string, dismissed: Iterable<string> = []): Suggestion[] {
  const skip = new Set(dismissed);
  const out: Suggestion[] = [];

  const byName = new Map<string, Address[]>();
  for (const a of addresses) {
    if (a.members?.length) continue; // a combined label's name is not a person's name
    const k = nameKey(a.name);
    if (k) byName.set(k, [...(byName.get(k) ?? []), a]);
  }
  for (const group of byName.values()) {
    if (group.length < 2) continue;
    const ids = group.map((a) => a.id);
    const keys = new Set(group.map((a) => addressKey(a, home)));
    out.push({ kind: "duplicate", ids, key: keyOf("duplicate", ids), sameAddress: keys.size === 1 });
  }

  const byAddress = new Map<string, Address[]>();
  for (const a of addresses) {
    const k = addressKey(a, home);
    if (k) byAddress.set(k, [...(byAddress.get(k) ?? []), a]);
  }
  for (const group of byAddress.values()) {
    // One per person: duplicates of the same name are handled above.
    const people = new Map<string, Address>();
    for (const a of group) {
      const k = a.members?.length ? `#${a.id}` : nameKey(a.name) || `#${a.id}`;
      if (!people.has(k)) people.set(k, a);
    }
    if (people.size < 2) continue;
    const ids = [...people.values()].map((a) => a.id);
    out.push({ kind: "household", ids, key: keyOf("household", ids), sameAddress: true });
  }

  const order = new Map(addresses.map((a, i) => [a.id, i]));
  return out
    .filter((s) => !skip.has(s.key))
    .map((s) => ({ ...s, ids: [...s.ids].sort((x, y) => order.get(x)! - order.get(y)!) }))
    .sort((x, y) => order.get(x.ids[0])! - order.get(y.ids[0])!);
}

/** The people a label stands for (a combined label's members, or itself). */
const people = (a: Address): Address[] => (a.members?.length ? a.members : [a]);

/**
 * One name line for several people: a shared last name is written once.
 * "Liisa Virtanen" + "Pekka Virtanen" → "Liisa ja Pekka Virtanen".
 */
export function combineNames(names: string[], and: string): string {
  const clean = names.map((n) => n.replace(/\s+/g, " ").trim()).filter(Boolean);
  const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${and} ${xs[xs.length - 1]}`);
  const words = clean.map((n) => n.split(" "));
  const last = words[0]?.at(-1)?.toLocaleLowerCase();
  const shared = words.length > 1 && words.every((w) => w.length > 1 && w.at(-1)!.toLocaleLowerCase() === last);
  return shared ? `${list(words.map((w) => w.slice(0, -1).join(" ")))} ${words[0].at(-1)}` : list(clean);
}

export const householdNames = (addresses: Address[]) => addresses.flatMap(people).map((a) => a.name);

const stripMembers = ({ members: _m, ...rest }: Address): Address => rest;

/** Replace the given addresses with one combined label at the first one's position. */
export function combineHousehold(l: RecipientList, ids: string[], name: string): RecipientList {
  const chosen = l.addresses.filter((a) => ids.includes(a.id));
  if (chosen.length < 2) return l;
  const [first] = chosen;
  const { original: _o, edited: _e, alternatives: _al, altIndex: _ai, altPicked: _ap, ...base } = stripMembers(first);
  const label: Address = {
    ...base,
    id: newId("household"),
    source: "household",
    name,
    members: chosen.flatMap(people).map(stripMembers),
  };
  if (label.lines?.length) label.lines = [name, ...label.lines.slice(1)];
  const sentDates = chosen.map((a) => l.sent[a.id]);
  const sent = { ...l.sent };
  for (const id of ids) delete sent[id];
  if (sentDates.every(Boolean)) sent[label.id] = sentDates.sort().at(-1)!;
  const allExcluded = chosen.every((a) => l.excluded.includes(a.id));
  return {
    ...l,
    addresses: l.addresses.flatMap((a) => (a.id === first.id ? [label] : ids.includes(a.id) ? [] : [a])),
    excluded: [...l.excluded.filter((id) => !ids.includes(id)), ...(allExcluded ? [label.id] : [])],
    sent,
  };
}

/** Split a combined label back into the people it was made from. */
export function separateHousehold(l: RecipientList, id: string): RecipientList {
  const label = l.addresses.find((a) => a.id === id);
  if (!label?.members?.length) return l;
  const members = label.members;
  const sent = { ...l.sent };
  if (sent[id]) for (const m of members) sent[m.id] = sent[id];
  delete sent[id];
  const excluded = l.excluded.includes(id) ? [...l.excluded.filter((x) => x !== id), ...members.map((m) => m.id)] : l.excluded;
  return {
    ...l,
    addresses: l.addresses.flatMap((a) => (a.id === id ? members : [a])),
    excluded,
    sent,
    // Do not suggest the same household again right away.
    dismissed: [
      ...(l.dismissed ?? []),
      keyOf(
        "household",
        members.map((m) => m.id),
      ),
    ],
  };
}

/** Keep one of duplicates; the others are removed and stay away when contacts are fetched again. */
export function keepOne(l: RecipientList, keepId: string, ids: string[]): RecipientList {
  const drop = ids.filter((id) => id !== keepId);
  const sent = { ...l.sent };
  const latest = ids
    .map((id) => l.sent[id])
    .filter(Boolean)
    .sort()
    .at(-1);
  for (const id of drop) delete sent[id];
  if (latest && !sent[keepId]) sent[keepId] = latest;
  const allExcluded = ids.every((id) => l.excluded.includes(id));
  return {
    ...l,
    addresses: l.addresses.filter((a) => !drop.includes(a.id)),
    excluded: l.excluded.filter((id) => !drop.includes(id) && (id !== keepId || allExcluded)),
    sent,
    absorbed: [...new Set([...(l.absorbed ?? []), ...drop])],
  };
}

export function dismissSuggestion(l: RecipientList, key: string): RecipientList {
  return { ...l, dismissed: [...new Set([...(l.dismissed ?? []), key])] };
}

/** Ids that should not be added again: members of combined labels and removed duplicates. */
export function hiddenIds(l: RecipientList): Set<string> {
  return new Set([...l.addresses.flatMap((a) => (a.members ?? []).map((m) => m.id)), ...(l.absorbed ?? [])]);
}
