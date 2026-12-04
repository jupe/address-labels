import { describe, expect, it } from "vitest";
import { emptyAddress } from "./address";
import { lastNameOf, sortAddresses } from "./sort";

const a = (id: string, name: string, postalCode: string, countryCode = "") =>
  emptyAddress({ id, name, street: "Katu 1", postalCode, city: "X", countryCode });

const list = [
  a("1", "Pekka Virtanen", "33100"),
  a("2", "Anna Svensson", "111 22", "SE"),
  a("3", "Matti Aalto", "00100"),
  a("4", "Erika Mustermann", "10115", "DE"),
  a("5", "Liisa ja Pekka Österberg", "90100"),
];
const ids = (xs: { id: string }[]) => xs.map((x) => x.id).join("");

describe("sortAddresses", () => {
  it("keeps the original order for 'added'", () => {
    expect(sortAddresses(list, "added", "FI")).toBe(list);
  });

  it("sorts by name and by last name with the language's alphabet", () => {
    expect(ids(sortAddresses(list, "name", "FI", "fi"))).toBe("24531");
    // Finnish: Ö comes after V.
    expect(ids(sortAddresses(list, "lastName", "FI", "fi"))).toBe("34215");
  });

  it("sorts by postal code with domestic mail first", () => {
    // Abroad by country name in the language: Ruotsi (SE) before Saksa (DE).
    expect(ids(sortAddresses(list, "postalCode", "FI", "fi"))).toBe("31524");
  });

  it("groups by country, domestic first", () => {
    const order = ids(sortAddresses(list, "country", "FI", "en"));
    expect(order.slice(0, 3)).toBe("531");
    expect(order.slice(3)).toBe("42"); // Germany before Sweden
  });

  it("does not change the input", () => {
    const copy = [...list];
    sortAddresses(list, "name", "FI");
    expect(list).toEqual(copy);
  });
});

describe("lastNameOf", () => {
  it("ignores company forms and anything after a slash", () => {
    expect(lastNameOf("Liisa ja Pekka Virtanen")).toBe("Virtanen");
    expect(lastNameOf("Muster GmbH")).toBe("Muster");
    expect(lastNameOf("Esimerkki Oy / Johanna Laine")).toBe("Esimerkki");
  });
});
