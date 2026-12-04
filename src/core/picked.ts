/**
 * Contacts chosen with the browser's contact picker (Contact Picker API:
 * Chrome on Android). The phone shows its own picker; only the contacts the
 * user picks, and only their names and postal addresses, reach the app.
 */
import { emptyAddress, newId, type Address, type AltAddress, type PostalFields } from "./address";
import { countryFromText, isKnownCode } from "./countries";

/** ContactAddress as the picker returns it (the PaymentAddress shape). */
export interface PickedAddress {
  addressLine?: string[];
  city?: string;
  country?: string;
  dependentLocality?: string;
  organization?: string;
  postalCode?: string;
  recipient?: string;
  region?: string;
  sortingCode?: string;
}

export interface PickedContact {
  name?: string[];
  address?: PickedAddress[];
}

const clean = (s: string | undefined) => (s ?? "").trim();

function toFields(a: PickedAddress): PostalFields {
  const country = clean(a.country);
  const code = isKnownCode(country) ? country.toUpperCase() : countryFromText(country);
  return {
    street: (a.addressLine ?? []).map(clean).filter(Boolean).join("\n"),
    extended: clean(a.dependentLocality),
    poBox: "",
    postalCode: clean(a.postalCode) || clean(a.sortingCode),
    city: clean(a.city),
    region: clean(a.region),
    // The picker gives an ISO code; keep a name only when it is not one.
    country: code && country.length === 2 ? "" : country,
    countryCode: code,
  };
}

const hasContent = (a: PickedAddress) => !!(a.addressLine?.some((l) => l.trim()) || clean(a.postalCode) || clean(a.city));

export function pickedToAddresses(contacts: PickedContact[]): { addresses: Address[]; withoutAddress: string[] } {
  const addresses: Address[] = [];
  const withoutAddress: string[] = [];
  for (const c of contacts) {
    const all = (c.address ?? []).filter(hasContent);
    const name = clean(c.name?.find((n) => n.trim())) || clean(all[0]?.recipient) || clean(all[0]?.organization);
    if (!all.length) {
      if (name) withoutAddress.push(name);
      continue;
    }
    const a = emptyAddress({ id: newId("phone"), source: "phone", name, ...toFields(all[0]) });
    if (all.length > 1) {
      // The picker does not say which address is home or work: name them by place.
      a.alternatives = all.map((x, i): AltAddress => ({
        label: clean(x.city) || clean(x.addressLine?.[0]) || `#${i + 1}`,
        fields: toFields(x),
      }));
      a.altIndex = 0;
    }
    addresses.push(a);
  }
  return { addresses, withoutAddress };
}

interface ContactsManager {
  getProperties(): Promise<string[]>;
  select(props: string[], options?: { multiple?: boolean }): Promise<PickedContact[]>;
}

function manager(): ContactsManager | null {
  const nav = typeof navigator !== "undefined" ? (navigator as Navigator & { contacts?: ContactsManager }) : null;
  return nav?.contacts && typeof window !== "undefined" && "ContactsManager" in window ? nav.contacts : null;
}

/** Whether this browser can pick contacts with their postal addresses. */
export async function canPickAddresses(): Promise<boolean> {
  const m = manager();
  if (!m) return false;
  try {
    return (await m.getProperties()).includes("address");
  } catch {
    return false;
  }
}

/** Opens the phone's contact picker. Resolves to [] when the user cancels. */
export async function pickContacts(): Promise<PickedContact[]> {
  const m = manager();
  if (!m) return [];
  return m.select(["name", "address"], { multiple: true });
}
