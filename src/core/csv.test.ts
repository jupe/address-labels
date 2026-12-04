import { describe, expect, it } from "vitest";
import { emptyAddress, formatAddress } from "./address";
import { exportCsv, importCsv, parseCsv } from "./csv";

describe("parseCsv", () => {
  it("handles quotes, embedded delimiters and newlines", () => {
    expect(parseCsv('a,b\n"x, y","multi\nline"\n')).toEqual([["a", "b"], ["x, y", "multi\nline"]]);
  });

  it("detects semicolons and strips BOM", () => {
    expect(parseCsv("﻿nimi;maa\r\nMatti;Suomi\r\n")).toEqual([["nimi", "maa"], ["Matti", "Suomi"]]);
  });
});

describe("importCsv", () => {
  it("reads Finnish headers", () => {
    const r = importCsv("nimi;katuosoite;postinumero;postitoimipaikka\nMatti;Katu 1;00100;Helsinki\n");
    expect(r.addresses).toHaveLength(1);
    expect(formatAddress(r.addresses[0])).toEqual(["Matti", "Katu 1", "00100 HELSINKI"]);
  });

  it("reads Google Contacts CSV export", () => {
    const csv =
      "First Name,Middle Name,Last Name,Address 1 - Type,Address 1 - Formatted,Address 1 - Street,Address 1 - City,Address 1 - PO Box,Address 1 - Region,Address 1 - Postal Code,Address 1 - Country,Address 1 - Extended Address\n" +
      'Liisa,,Virtanen,Home,"Kuja 2\n33100 Tampere",Kuja 2,Tampere,,,33100,Finland,\n';
    const r = importCsv(csv);
    expect(formatAddress(r.addresses[0])).toEqual(["Liisa Virtanen", "Kuja 2", "33100 TAMPERE"]);
  });

  it("reports an unknown format", () => {
    expect(importCsv("foo,bar\n1,2\n").unknownFormat).toBe(true);
  });
});

it("export → import round-trips", () => {
  const a = emptyAddress({ name: 'Matti "Masa" M', street: "Katu 1; B", postalCode: "00100", city: "Helsinki", country: "Suomi" });
  const back = importCsv(exportCsv([a])).addresses[0];
  expect([back.name, back.street, back.postalCode, back.city, back.country]).toEqual([a.name, a.street, a.postalCode, a.city, a.country]);
});
