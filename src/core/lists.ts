/** Named recipient lists with "sent" tracking, kept in the browser. */
import type { Address } from "./address";

export interface RecipientList {
  id: string;
  /** Empty for the first, automatically created list (shown with a localized default name). */
  name: string;
  addresses: Address[];
  /** Ids unticked by the user. */
  excluded: string[];
  /** Address id → ISO date (YYYY-MM-DD) when it was marked as sent. */
  sent: Record<string, string>;
  created: string;
  updated: string;
  /** Household and duplicate suggestions the user answered "keep separate" to. */
  dismissed?: string[];
  /** Ids removed as duplicates, so fetching contacts again does not bring them back. */
  absorbed?: string[];
}

export interface ListsState {
  lists: RecipientList[];
  activeId: string;
}

let n = 0;
const now = () => new Date().toISOString();
export const today = () => now().slice(0, 10);

export function newList(name = "", addresses: Address[] = []): RecipientList {
  n += 1;
  return { id: `list-${Date.now().toString(36)}-${n}`, name, addresses, excluded: [], sent: {}, created: now(), updated: now() };
}

/** Next year's list: the same recipients, all selected, nothing marked as sent. */
export function duplicateList(l: RecipientList, name: string): RecipientList {
  // Answers about households and duplicates carry over; sent marks do not.
  return {
    ...newList(
      name,
      l.addresses.map((a) => ({ ...a })),
    ),
    dismissed: [...(l.dismissed ?? [])],
    absorbed: [...(l.absorbed ?? [])],
  };
}

/** Drop selections and sent marks of addresses that are no longer on the list. */
export function pruneList(l: RecipientList): RecipientList {
  const ids = new Set(l.addresses.map((a) => a.id));
  const sent = Object.fromEntries(Object.entries(l.sent).filter(([id]) => ids.has(id)));
  return { ...l, excluded: l.excluded.filter((id) => ids.has(id)), sent };
}

export function setSent(l: RecipientList, ids: string[], on: boolean, date = today()): RecipientList {
  const sent = { ...l.sent };
  for (const id of ids) {
    if (on) sent[id] = date;
    else delete sent[id];
  }
  return { ...l, sent, updated: now() };
}

export const activeList = (s: ListsState): RecipientList => s.lists.find((l) => l.id === s.activeId) ?? s.lists[0];

/** Replace one list (by id) and stamp it as updated. */
export function updateList(s: ListsState, l: RecipientList): ListsState {
  const next = pruneList({ ...l, updated: now() });
  return { ...s, lists: s.lists.map((x) => (x.id === l.id ? next : x)) };
}

export function addList(s: ListsState, l: RecipientList): ListsState {
  return { lists: [...s.lists, l], activeId: l.id };
}

/** Remove a list; there is always at least one. */
export function removeList(s: ListsState, id: string): ListsState {
  const lists = s.lists.filter((l) => l.id !== id);
  if (!lists.length) lists.push(newList());
  return { lists, activeId: s.activeId === id ? lists[0].id : s.activeId };
}

export function normalizeLists(raw: unknown): ListsState | null {
  const s = raw as Partial<ListsState> | null;
  if (!s || !Array.isArray(s.lists)) return null;
  const lists = s.lists
    .filter((l): l is RecipientList => !!l && typeof l.id === "string")
    .map((l) =>
      pruneList({
        id: l.id,
        name: typeof l.name === "string" ? l.name : "",
        addresses: Array.isArray(l.addresses) ? l.addresses : [],
        excluded: Array.isArray(l.excluded) ? l.excluded : [],
        sent: l.sent && typeof l.sent === "object" ? l.sent : {},
        created: l.created ?? now(),
        updated: l.updated ?? now(),
        dismissed: Array.isArray(l.dismissed) ? l.dismissed.filter((k) => typeof k === "string") : [],
        absorbed: Array.isArray(l.absorbed) ? l.absorbed.filter((k) => typeof k === "string") : [],
      }),
    );
  if (!lists.length) return null;
  return { lists, activeId: lists.some((l) => l.id === s.activeId) ? s.activeId! : lists[0].id };
}
