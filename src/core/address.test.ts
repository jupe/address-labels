import { describe, expect, it } from "vitest";
import { addressIssues, emptyAddress, formatAddress, hasPostalData } from "./address";

const a = (p: Parameters<typeof emptyAddress>[0]) => emptyAddress(p);

describe("formatAddress", () => {
  it("formats a domestic Finnish address the Posti way", () => {
    expect(
      formatAddress(
        a({ name: "Matti Meikäläinen", street: "Esimerkkikatu 1 A 2", postalCode: "00100", city: "Helsinki", country: "Suomi" }),
      ),
    ).toEqual(["Matti Meikäläinen", "Esimerkkikatu 1 A 2", "00100 HELSINKI"]);
  });

  it("treats a missing country as domestic", () => {
    expect(formatAddress(a({ name: "A", street: "Katu 1", postalCode: "33100", city: "Tampere" })).at(-1)).toBe("33100 TAMPERE");
  });

  it("adds the country line for foreign mail", () => {
    expect(
      formatAddress(
        a({ name: "Anna Svensson", street: "Storgatan 5", postalCode: "111 22", city: "Stockholm", country: "Sweden", countryCode: "se" }),
      ),
    ).toEqual(["Anna Svensson", "Storgatan 5", "111 22 STOCKHOLM", "SWEDEN"]);
  });

  it("puts the postal code after the city for US addresses", () => {
    expect(
      formatAddress(
        a({
          name: "John Doe",
          street: "1 Main St",
          city: "Springfield",
          region: "IL",
          postalCode: "62701",
          countryCode: "US",
          country: "United States",
        }),
      ),
    ).toEqual(["John Doe", "1 Main St", "SPRINGFIELD, IL 62701", "UNITED STATES"]);
  });

  it("respects a different home country", () => {
    const se = a({ name: "B", street: "Gatan 1", postalCode: "111 22", city: "Stockholm", countryCode: "SE" });
    expect(formatAddress(se, "SE")).toEqual(["B", "Gatan 1", "111 22 Stockholm"]);
  });

  it("prints hand-edited lines as-is", () => {
    expect(formatAddress(a({ name: "X", street: "Y", lines: ["Rivi 1", " ", "Rivi 2"] }))).toEqual(["Rivi 1", "Rivi 2"]);
  });

  it("splits a multi-line street", () => {
    expect(formatAddress(a({ name: "B", street: "c/o Firma\nKatu 2", postalCode: "00200", city: "Helsinki" }))).toEqual([
      "B",
      "c/o Firma",
      "Katu 2",
      "00200 HELSINKI",
    ]);
  });
});

describe("countries", () => {
  it("recognises country names in many languages", () => {
    expect(formatAddress(a({ name: "N", street: "S 1", postalCode: "10115", city: "Berlin", country: "Saksa" })).at(-1)).toBe("SAKSA");
    expect(formatAddress(a({ name: "N", street: "S 1", postalCode: "10115", city: "Berlin", country: "Deutschland" }), "DE")).toEqual([
      "N",
      "S 1",
      "10115 Berlin",
    ]);
  });

  it("prints the English country name when only a code is known", () => {
    expect(formatAddress(a({ name: "N", street: "Rua 1", postalCode: "1000-001", city: "Lisboa", countryCode: "PT" })).at(-1)).toBe(
      "PORTUGAL",
    );
  });
});

describe("addressIssues", () => {
  it("flags missing parts and unknown countries", () => {
    expect(addressIssues(a({ name: "N", street: "S", postalCode: "1", city: "C" }))).toEqual([]);
    expect(addressIssues(a({ name: "N", city: "C", country: "Atlantis" }))).toEqual(["noStreet", "noPostalCode", "unknownCountry"]);
  });
});

describe("hasPostalData", () => {
  it("is false for a name-only contact", () => {
    expect(hasPostalData(a({ name: "Only name" }))).toBe(false);
    expect(hasPostalData(a({ name: "N", city: "Oulu" }))).toBe(true);
  });
});
