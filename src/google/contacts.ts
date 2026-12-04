/** Google People API calls made directly from the browser. */
import { emptyAddress, type Address } from "../core/address";

const API = "https://people.googleapis.com/v1";
const BATCH = 200; // people:batchGet limit

export class AuthExpiredError extends Error {
  constructor() {
    super("Google-kirjautuminen on vanhentunut. Kirjaudu uudelleen.");
  }
}

export interface ContactLabel {
  id: string; // contactGroups/xxxx
  name: string;
  count: number;
  system: boolean;
}

type Fetch = typeof fetch;

async function get<T>(path: string, token: string, f: Fetch): Promise<T> {
  const res = await f(`${API}/${path}`, { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 401) throw new AuthExpiredError();
  if (!res.ok) {
    let msg = `${res.status} ${res.statusText}`;
    try {
      const body = await res.json();
      msg = body?.error?.message ?? msg;
    } catch {
      /* ignore */
    }
    if (res.status === 403 && /People API has not been used|disabled/i.test(msg))
      msg = "People API ei ole käytössä Google Cloud -projektissa. Ota se käyttöön (ks. ohjeet).";
    throw new Error(`Google People API: ${msg}`);
  }
  return res.json() as Promise<T>;
}

interface GroupDto {
  resourceName: string;
  name?: string;
  formattedName?: string;
  groupType?: string;
  memberCount?: number;
  memberResourceNames?: string[];
}

// System groups worth offering besides the user's own labels.
const USEFUL_SYSTEM = new Set(["contactGroups/starred", "contactGroups/myContacts"]);

export async function listLabels(token: string, f: Fetch = fetch): Promise<ContactLabel[]> {
  const out: ContactLabel[] = [];
  let pageToken = "";
  do {
    const q = new URLSearchParams({ pageSize: "1000", groupFields: "name,groupType,memberCount" });
    if (pageToken) q.set("pageToken", pageToken);
    const r = await get<{ contactGroups?: GroupDto[]; nextPageToken?: string }>(`contactGroups?${q}`, token, f);
    for (const g of r.contactGroups ?? []) {
      const system = g.groupType === "SYSTEM_CONTACT_GROUP";
      if (system && !USEFUL_SYSTEM.has(g.resourceName)) continue;
      out.push({ id: g.resourceName, name: g.formattedName || g.name || g.resourceName, count: g.memberCount ?? 0, system });
    }
    pageToken = r.nextPageToken ?? "";
  } while (pageToken);
  return out.sort((a, b) => Number(a.system) - Number(b.system) || a.name.localeCompare(b.name, "fi"));
}

interface FieldMeta {
  primary?: boolean;
}
interface PersonDto {
  resourceName: string;
  names?: { displayName?: string; metadata?: FieldMeta }[];
  organizations?: { name?: string; metadata?: FieldMeta }[];
  addresses?: AddressDto[];
}
interface AddressDto {
  metadata?: FieldMeta;
  type?: string;
  formattedValue?: string;
  streetAddress?: string;
  extendedAddress?: string;
  poBox?: string;
  postalCode?: string;
  city?: string;
  region?: string;
  country?: string;
  countryCode?: string;
}

const pickPrimary = <T extends { metadata?: FieldMeta }>(xs: T[] | undefined): T | undefined => xs?.find((x) => x.metadata?.primary) ?? xs?.[0];

export function pickAddress(list: AddressDto[] | undefined): AddressDto | undefined {
  if (!list?.length) return undefined;
  return list.find((a) => a.metadata?.primary) ?? list.find((a) => a.type === "home") ?? list[0];
}

export function personToAddress(p: PersonDto): Address | null {
  const name = pickPrimary(p.names)?.displayName ?? pickPrimary(p.organizations)?.name ?? "";
  const a = pickAddress(p.addresses);
  if (!a) return null;
  const addr = emptyAddress({
    id: p.resourceName,
    source: "google",
    name,
    street: a.streetAddress ?? "",
    extended: a.extendedAddress ?? "",
    poBox: a.poBox ?? "",
    postalCode: a.postalCode ?? "",
    city: a.city ?? "",
    region: a.region ?? "",
    country: a.country ?? "",
    countryCode: a.countryCode ?? "",
  });
  // Only a free-text address was entered → print it as lines.
  if (!addr.street && !addr.postalCode && !addr.city && !addr.poBox && a.formattedValue) {
    addr.lines = [name, ...a.formattedValue.split(/\r?\n/)].filter((l) => l.trim());
  }
  return addr;
}

export interface FetchResult {
  addresses: Address[];
  /** Display names of contacts on the labels that have no postal address. */
  withoutAddress: string[];
}

export async function fetchAddresses(token: string, labelIds: string[], f: Fetch = fetch): Promise<FetchResult> {
  const members: string[] = [];
  const seen = new Set<string>();
  for (const id of labelIds) {
    const g = await get<GroupDto>(`${id}?maxMembers=10000`, token, f);
    for (const m of g.memberResourceNames ?? []) {
      if (!seen.has(m)) {
        seen.add(m);
        members.push(m);
      }
    }
  }
  const people: PersonDto[] = [];
  for (let i = 0; i < members.length; i += BATCH) {
    const q = new URLSearchParams({ personFields: "names,organizations,addresses" });
    for (const m of members.slice(i, i + BATCH)) q.append("resourceNames", m);
    const r = await get<{ responses?: { person?: PersonDto }[] }>(`people:batchGet?${q}`, token, f);
    for (const x of r.responses ?? []) if (x.person) people.push(x.person);
  }
  const addresses: Address[] = [];
  const withoutAddress: string[] = [];
  for (const p of people) {
    const a = personToAddress(p);
    if (a) addresses.push(a);
    else withoutAddress.push(pickPrimary(p.names)?.displayName ?? p.resourceName);
  }
  addresses.sort((a, b) => a.name.localeCompare(b.name, "fi"));
  return { addresses, withoutAddress: withoutAddress.sort((a, b) => a.localeCompare(b, "fi")) };
}
