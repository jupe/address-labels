/** Persistence in the browser's localStorage (nothing leaves the browser). */
import type { Address } from "./address";
import { validateLayout, type Layout } from "./layout";
import type { CustomFont } from "./pdf";
import { DEFAULT_OPTIONS, type RenderOptions } from "./plan";
import { newList, normalizeLists, pruneList, type ListsState } from "./lists";
import { DEFAULT_LAYOUT_ID, PRESETS } from "./presets";
import { isSortKey, type SortKey } from "./sort";
import { defaultStampSettings, type StampSettings } from "./stamps";

const PREFIX = "address-labels:";
/** Prefix used before the project was renamed; data is moved over once. */
const LEGACY_PREFIX = "postaddrprinter:";
const KEYS = ["settings", "layouts", "list", "lists", "font"] as const;

export interface Settings {
  layoutId: string;
  options: RenderOptions;
  /** Google Contacts labels (contactGroup resource names) last used. */
  labelIds: string[];
  /** OAuth client id; overrides the one baked in at build time. */
  clientId: string;
  /** UI language; null = follow the browser. */
  lang: string | null;
  /** The privacy notice has been acknowledged. */
  privacyAck: boolean;
  stamps: StampSettings;
  /** Order of the recipient list and of printing. */
  sort: SortKey;
}

export interface SettingDefaults {
  homeCountry: string;
  layoutId: string;
  currency: string;
}

export interface SavedList {
  addresses: Address[];
  /** Ids unticked by the user. */
  excluded: string[];
}

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function memoryStore(): Store {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}

let store: Store = typeof localStorage !== "undefined" ? localStorage : memoryStore();

/** For tests. */
export function useStore(s: Store) {
  store = s;
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = store.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    store.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* quota / private mode – settings just won't persist */
  }
}

/** Settings saved before font choice existed still carry the old 11 pt default. */
function migrateOptions(o: RenderOptions, saved: Partial<RenderOptions> | undefined): RenderOptions {
  if (saved && saved.fontFamily === undefined && saved.fontSize === 11) return { ...o, fontSize: 12 };
  return o;
}

export function loadSettings(defaults: Partial<SettingDefaults> = {}): Settings {
  const s = read<Partial<Settings>>("settings", {});
  const stampDefaults = defaultStampSettings(defaults.currency);
  return {
    layoutId: s.layoutId ?? defaults.layoutId ?? DEFAULT_LAYOUT_ID,
    options: migrateOptions(
      { ...DEFAULT_OPTIONS, homeCountry: defaults.homeCountry ?? DEFAULT_OPTIONS.homeCountry, ...(s.options ?? {}) },
      s.options,
    ),
    labelIds: Array.isArray(s.labelIds) ? s.labelIds : [],
    clientId: s.clientId ?? "",
    lang: typeof s.lang === "string" ? s.lang : null,
    privacyAck: s.privacyAck === true,
    sort: isSortKey(s.sort) ? s.sort : "added",
    stamps: {
      ...stampDefaults,
      ...(s.stamps ?? {}),
      zones: { ...stampDefaults.zones, ...(s.stamps?.zones ?? {}) },
    },
  };
}

export function saveSettings(s: Settings) {
  write("settings", s);
}

export function loadCustomLayouts(): Layout[] {
  const list = read<Layout[]>("layouts", []);
  return Array.isArray(list) ? list.filter((l) => l && l.id && validateLayout(l).length === 0).map((l) => ({ ...l, builtin: false })) : [];
}

export function saveCustomLayouts(layouts: Layout[]) {
  write(
    "layouts",
    layouts.map(({ builtin: _b, ...rest }) => rest),
  );
}

export function allLayouts(custom: Layout[] = loadCustomLayouts()): Layout[] {
  return [...PRESETS, ...custom];
}

/** All recipient lists. The single list of earlier versions becomes the first one. */
export function loadLists(): ListsState {
  const saved = normalizeLists(read<unknown>("lists", null));
  if (saved) return saved;
  const l = read<Partial<SavedList>>("list", {});
  const first = newList("", Array.isArray(l.addresses) ? l.addresses : []);
  first.excluded = Array.isArray(l.excluded) ? l.excluded : [];
  return { lists: [pruneList(first)], activeId: first.id };
}

export function saveLists(s: ListsState) {
  write("lists", s);
  store.removeItem(PREFIX + "list");
}

/** Removes everything this app has stored in the browser. */
export function clearAll() {
  for (const key of KEYS) {
    store.removeItem(PREFIX + key);
    store.removeItem(LEGACY_PREFIX + key);
  }
}

/** The user's own TrueType font (base64), kept only in this browser. */
export function loadCustomFont(): CustomFont | null {
  const f = read<CustomFont | null>("font", null);
  return f && typeof f.name === "string" && typeof f.data === "string" && f.data ? f : null;
}

/** Returns false when the browser's storage is full. */
export function saveCustomFont(f: CustomFont | null): boolean {
  try {
    if (f) store.setItem(PREFIX + "font", JSON.stringify(f));
    else store.removeItem(PREFIX + "font");
    return true;
  } catch {
    return false;
  }
}

/** Export custom sheets as a JSON file body. */
export function exportLayouts(layouts: Layout[]): string {
  return JSON.stringify({ "address-labels": 1, layouts: layouts.map(({ builtin: _b, ...rest }) => rest) }, null, 2);
}

/** Parse an exported JSON; returns valid sheets and the count of rejected ones. */
export function importLayouts(json: string): { layouts: Layout[]; rejected: number } {
  const data = JSON.parse(json);
  const list: unknown[] = Array.isArray(data) ? data : Array.isArray(data?.layouts) ? data.layouts : [];
  const layouts: Layout[] = [];
  let rejected = 0;
  for (const item of list) {
    const l = { ...(item as Layout), builtin: false };
    if (typeof l.id === "string" && !PRESETS.some((p) => p.id === l.id) && validateLayout(l).length === 0) layouts.push(l);
    else rejected++;
  }
  return { layouts, rejected };
}

/** Move data saved under the old project name to the current keys (once). */
export function migrateLegacyKeys() {
  for (const key of KEYS) {
    const old = store.getItem(LEGACY_PREFIX + key);
    if (old === null) continue;
    try {
      if (store.getItem(PREFIX + key) === null) store.setItem(PREFIX + key, old);
      store.removeItem(LEGACY_PREFIX + key);
    } catch {
      // Storage full: keep the old copy, it is still readable next time.
    }
  }
}
