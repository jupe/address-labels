import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { formatAddress } from "./address";
import { parseCsv } from "./csv";
import { guessMapping, parsePaste, rowsToAddresses } from "./importer";
import { readOds, readXlsx } from "./spreadsheet";

const imp = (rows: string[][], home = "FI") => rowsToAddresses(rows, guessMapping(rows), home).addresses;

describe("guessMapping", () => {
  it("recognises Finnish, German and Portuguese headers", () => {
    expect(guessMapping([["Nimi", "Katuosoite", "Postinumero", "Postitoimipaikka", "Maa"]]).fields).toEqual([
      "name",
      "street",
      "postalCode",
      "city",
      "country",
    ]);
    expect(guessMapping([["Vorname", "Nachname", "Straße", "PLZ", "Ort", "Land"]]).fields).toEqual([
      "firstName",
      "lastName",
      "street",
      "postalCode",
      "city",
      "country",
    ]);
    expect(guessMapping([["Nome", "Morada", "Código Postal", "Localidade", "País"]]).fields).toEqual([
      "name",
      "street",
      "postalCode",
      "city",
      "country",
    ]);
  });

  it("guesses columns of a headerless table from content", () => {
    const m = guessMapping([
      ["Matti M", "Katu 1", "00100", "Helsinki"],
      ["Liisa V", "Kuja 2 B", "33100", "Tampere"],
    ]);
    expect(m).toEqual({ hasHeader: false, fields: ["name", "street", "postalCode", "city"] });
  });
});

describe("rowsToAddresses", () => {
  it("joins first/last name, splits 'postal code + city' and pads Excel-mangled postcodes", () => {
    const [a] = imp([
      ["Etunimi", "Sukunimi", "Osoite", "Postinumero ja toimipaikka"],
      ["Liisa", "Virtanen", "Kuja 2", "00500 Helsinki"],
    ]);
    expect(formatAddress(a)).toEqual(["Liisa Virtanen", "Kuja 2", "00500 HELSINKI"]);
    const [b] = imp([
      ["Name", "Street", "Zip", "City"],
      ["N", "S 1", "100", "Helsinki"],
    ]);
    expect(b.postalCode).toBe("00100");
  });

  it("reads Google Contacts CSV (multiple name columns, Address 1 only)", () => {
    const rows = parseCsv(
      "First Name,Middle Name,Last Name,Organization Name,Address 1 - Formatted,Address 1 - Street,Address 1 - City,Address 1 - Postal Code,Address 1 - Country,Address 2 - Street\n" +
        'Liisa,Maria,Virtanen,,"x",Kuja 2,Tampere,33100,Finland,Other 9\n',
    );
    expect(formatAddress(imp(rows)[0])).toEqual(["Liisa Maria Virtanen", "Kuja 2", "33100 TAMPERE"]);
  });

  it("puts a company under the person and recognises foreign countries", () => {
    const [a] = imp([
      ["Name", "Company", "Street", "PLZ", "Ort", "Land"],
      ["Hans M", "ACME GmbH", "Hauptstr. 1", "10115", "Berlin", "Deutschland"],
    ]);
    expect(formatAddress(a)).toEqual(["Hans M", "ACME GmbH", "Hauptstr. 1", "10115 BERLIN", "DEUTSCHLAND"]);
    expect(a.countryCode).toBe("DE");
  });
});

describe("parsePaste", () => {
  it("treats tab-separated text as a table", () => {
    const r = parsePaste("Nimi\tOsoite\nMatti\tKatu 1\n", "FI");
    expect(r.kind).toBe("table");
  });

  it("splits free text into address blocks and structures them", () => {
    const r = parsePaste(
      "Matti Meikäläinen\nEsimerkkikatu 1\n00100 Helsinki\n\nAnna Svensson\nStorgatan 5\n111 22 Stockholm\nRuotsi\n\nJust a name",
      "FI",
    );
    if (r.kind !== "blocks") throw new Error("expected blocks");
    expect(r.addresses.map((a) => formatAddress(a))).toEqual([
      ["Matti Meikäläinen", "Esimerkkikatu 1", "00100 HELSINKI"],
      ["Anna Svensson", "Storgatan 5", "111 22 STOCKHOLM", "RUOTSI"],
      ["Just a name"],
    ]);
    expect(r.addresses[1].countryCode).toBe("SE");
  });
});

describe("spreadsheet readers", () => {
  it("reads the first sheet of an .xlsx (shared + inline strings, gaps)", () => {
    const zip = zipSync({
      "xl/workbook.xml": strToU8('<workbook><sheets><sheet name="Osoitteet" sheetId="1" r:id="rId7"/></sheets></workbook>'),
      "xl/_rels/workbook.xml.rels": strToU8(
        '<Relationships><Relationship Id="rId7" Type="x" Target="worksheets/sheet3.xml"/></Relationships>',
      ),
      "xl/sharedStrings.xml": strToU8("<sst><si><t>Nimi</t></si><si><r><t>Matti </t></r><r><t>&amp; Liisa</t></r></si></sst>"),
      "xl/worksheets/sheet3.xml": strToU8(
        '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="inlineStr"><is><t>Postinumero</t></is></c></row>' +
          '<row r="2"><c r="A2" t="s"><v>1</v></c><c r="C2"><v>100</v></c></row></sheetData></worksheet>',
      ),
    });
    expect(readXlsx(zip)).toEqual([
      ["Nimi", "", "Postinumero"],
      ["Matti & Liisa", "", "100"],
    ]);
  });

  it("reads an .ods (repeated cells, spaces, line breaks)", () => {
    const content =
      '<office:document-content><office:body><office:spreadsheet><table:table table:name="A">' +
      '<table:table-row><table:table-cell><text:p>Nimi</text:p></table:table-cell><table:table-cell table:number-columns-repeated="2"><text:p>x</text:p></table:table-cell></table:table-row>' +
      '<table:table-row><table:table-cell><text:p>A<text:s text:c="2"/>B</text:p></table:table-cell><table:table-cell><text:p>r1<text:line-break/>r2</text:p></table:table-cell><table:table-cell table:number-columns-repeated="1000"/></table:table-row>' +
      '<table:table-row table:number-rows-repeated="1000"><table:table-cell table:number-columns-repeated="1000"/></table:table-row>' +
      "</table:table></office:spreadsheet></office:body></office:document-content>";
    expect(readOds(zipSync({ "content.xml": strToU8(content) }))).toEqual([
      ["Nimi", "x", "x"],
      ["A  B", "r1\nr2"],
    ]);
  });
});
