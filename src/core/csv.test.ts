import { describe, expect, it } from "vitest";
import { emptyAddress, formatAddress } from "./address";
import { exportCsv, parseCsv } from "./csv";
import { guessMapping, rowsToAddresses } from "./importer";

describe("parseCsv", () => {
  it("handles quotes, embedded delimiters and newlines", () => {
    expect(parseCsv('a,b\n"x, y","multi\nline"\n')).toEqual([
      ["a", "b"],
      ["x, y", "multi\nline"],
    ]);
  });

  it("detects semicolons and strips BOM", () => {
    expect(parseCsv("﻿nimi;maa\r\nMatti;Suomi\r\n")).toEqual([
      ["nimi", "maa"],
      ["Matti", "Suomi"],
    ]);
  });
});

it("export → import round-trips", () => {
  const a = emptyAddress({ name: 'Matti "Masa" M', street: "Katu 1; B", postalCode: "00100", city: "Helsinki", country: "Ruotsi" });
  const rows = parseCsv(exportCsv([a]));
  const back = rowsToAddresses(rows, guessMapping(rows), "FI").addresses[0];
  expect(formatAddress(back)).toEqual(formatAddress(a));
});

it("exports hand-written lines without losing them", () => {
  const a = emptyAddress({ lines: ["Nimi", "Rivi 2", "00100 HELSINKI"] });
  const rows = parseCsv(exportCsv([a], { name: "Nimi" }));
  expect(rows[0][0]).toBe("Nimi");
  expect(rows[1].slice(0, 2)).toEqual(["Nimi", "Rivi 2\n00100 HELSINKI"]);
});
