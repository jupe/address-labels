import { describe, expect, it } from "vitest";
import { formatAddress } from "../core/address";
import { AuthExpiredError, fetchAddresses, listLabels, personToAddress } from "./contacts";

function fakeFetch(routes: Record<string, unknown>, status = 200) {
  const calls: string[] = [];
  const f = (async (url: string, init?: RequestInit) => {
    calls.push(url);
    expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer T");
    const path = url.replace("https://people.googleapis.com/v1/", "");
    const key = Object.keys(routes).find((k) => path.startsWith(k));
    const body = key ? routes[key] : { error: { message: "not found" } };
    return new Response(JSON.stringify(body), { status: key ? status : 404 });
  }) as typeof fetch;
  return { f, calls };
}

describe("listLabels", () => {
  it("returns user labels first plus starred, follows pagination", async () => {
    let page = 0;
    const f = (async () => {
      page++;
      const body =
        page === 1
          ? {
              contactGroups: [
                {
                  resourceName: "contactGroups/starred",
                  formattedName: "Tähdellä merkityt",
                  groupType: "SYSTEM_CONTACT_GROUP",
                  memberCount: 3,
                },
                { resourceName: "contactGroups/chatBuddies", groupType: "SYSTEM_CONTACT_GROUP" },
              ],
              nextPageToken: "p2",
            }
          : {
              contactGroups: [
                { resourceName: "contactGroups/abc", formattedName: "Joulukortit", groupType: "USER_CONTACT_GROUP", memberCount: 42 },
              ],
            };
      return new Response(JSON.stringify(body));
    }) as typeof fetch;
    const labels = await listLabels("T", f);
    expect(labels.map((l) => [l.name, l.count])).toEqual([
      ["Joulukortit", 42],
      ["Tähdellä merkityt", 3],
    ]);
  });

  it("maps 401 to AuthExpiredError", async () => {
    const { f } = fakeFetch({ contactGroups: {} }, 401);
    await expect(listLabels("T", f)).rejects.toBeInstanceOf(AuthExpiredError);
  });
});

describe("personToAddress", () => {
  it("prefers the primary address, then home", () => {
    const a = personToAddress({
      resourceName: "people/1",
      names: [{ displayName: "Matti M" }],
      addresses: [
        { type: "work", streetAddress: "Työ 1", postalCode: "02100", city: "Espoo" },
        { type: "home", streetAddress: "Koti 2", postalCode: "00100", city: "Helsinki" },
      ],
    })!;
    expect(formatAddress(a)).toEqual(["Matti M", "Koti 2", "00100 HELSINKI"]);
  });

  it("falls back to formattedValue when fields are empty", () => {
    const a = personToAddress({
      resourceName: "people/2",
      names: [{ displayName: "N" }],
      addresses: [{ formattedValue: "Jokukatu 5\n00500 Helsinki" }],
    })!;
    expect(formatAddress(a)).toEqual(["N", "Jokukatu 5", "00500 Helsinki"]);
  });

  it("returns null without addresses", () => {
    expect(personToAddress({ resourceName: "people/3", names: [{ displayName: "X" }] })).toBeNull();
  });
});

describe("fetchAddresses", () => {
  it("merges several labels without duplicates and lists contacts without address", async () => {
    const { f, calls } = fakeFetch({
      "contactGroups/a": { memberResourceNames: ["people/1", "people/2"] },
      "contactGroups/b": { memberResourceNames: ["people/2", "people/3"] },
      "people:batchGet": {
        responses: [
          {
            person: { resourceName: "people/1", names: [{ displayName: "Öljynen" }], addresses: [{ streetAddress: "K 1", city: "Oulu" }] },
          },
          { person: { resourceName: "people/2", names: [{ displayName: "Aalto" }], addresses: [{ streetAddress: "K 2", city: "Turku" }] } },
          { person: { resourceName: "people/3", names: [{ displayName: "Ei Osoitetta" }] } },
        ],
      },
    });
    const r = await fetchAddresses("T", ["contactGroups/a", "contactGroups/b"], f);
    expect(r.addresses.map((a) => a.name)).toEqual(["Aalto", "Öljynen"]);
    expect(r.withoutAddress).toEqual(["Ei Osoitetta"]);
    const batch = calls.find((c) => c.includes("batchGet"))!;
    expect(new URL(batch).searchParams.getAll("resourceNames")).toEqual(["people/1", "people/2", "people/3"]);
  });
});

describe("contacts with several addresses", () => {
  const person = {
    resourceName: "people/c1",
    names: [{ displayName: "Liisa Virtanen" }],
    addresses: [
      { type: "work", formattedType: "Työ", streetAddress: "Työkatu 1", postalCode: "00100", city: "Helsinki" },
      {
        type: "home",
        formattedType: "Koti",
        streetAddress: "Kotikuja 7",
        postalCode: "33100",
        city: "Tampere",
        metadata: { primary: true },
      },
      { type: "other", formattedType: "Mökki", formattedValue: "Mökkitie 3\n41800 Korpilahti" },
      { type: "empty" },
    ],
  };

  it("keeps every address with content and starts with the primary one", async () => {
    const { carryAlternative, chooseAlternative } = await import("../core/address");
    const a = personToAddress(person)!;
    expect(a.alternatives!.map((x) => x.label)).toEqual(["Työ", "Koti", "Mökki"]);
    expect([a.altIndex, a.street]).toEqual([1, "Kotikuja 7"]);

    const cottage = chooseAlternative({ ...a, edited: true }, 2);
    expect(cottage.lines).toEqual(["Liisa Virtanen", "Mökkitie 3", "41800 Korpilahti"]);
    expect([cottage.altPicked, cottage.edited]).toEqual([true, undefined]);
    const work = chooseAlternative(cottage, 0);
    expect([work.street, work.lines]).toEqual(["Työkatu 1", undefined]);

    // Fetching again keeps the user's choice, even if the order changed.
    const fresh = personToAddress({ ...person, addresses: [...person.addresses].reverse() })!;
    expect(carryAlternative(work, fresh).street).toBe("Työkatu 1");
    expect(carryAlternative(a, fresh).street).toBe("Kotikuja 7");
  });

  it("has no alternatives for a single address", () => {
    const a = personToAddress({ ...person, addresses: [person.addresses[0]] })!;
    expect(a.alternatives).toBeUndefined();
  });
});
