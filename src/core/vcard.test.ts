import { describe, expect, it } from "vitest";
import { chooseAlternative, formatAddress } from "./address";
import { pickedToAddresses } from "./picked";
import { looksLikeVcard, parseVcards } from "./vcard";

const crlf = (lines: string[]) => lines.join("\r\n") + "\r\n";

// Shaped like a list shared from the iPhone Contacts app.
const iphone = crlf([
  "BEGIN:VCARD",
  "VERSION:3.0",
  "PRODID:-//Apple Inc.//iPhone OS 26.1//EN",
  "N:Meikäläinen;Matti;;;",
  "FN:Matti Meikäläinen",
  "TEL;type=CELL;type=VOICE;type=pref:+358 40 123 4567",
  "item1.ADR;type=WORK:;;Työkatu 5;Espoo;;02100;Suomi",
  "item1.X-ABADR:fi",
  "item2.ADR;type=HOME;type=pref:;;Esimerkkikatu 1 A 2;Helsinki;;00100;Suomi",
  "item2.X-ABADR:fi",
  "item3.ADR:;;Mökkitie 12;Korpilahti;;41800;Suomi",
  "item3.X-ABLabel:Mökki",
  "item4.ADR:;;Kesäkatu 3;Hanko;;10900;Suomi",
  "item4.X-ABLabel:_$!<Other>!$_",
  "UID:0F1E2D3C-AAAA-BBBB-CCCC-123456789ABC",
  "END:VCARD",
  "BEGIN:VCARD",
  "VERSION:3.0",
  "N:Ilman osoitetta;Ville;;;",
  "FN:Ville Ilman osoitetta",
  "TEL;type=CELL:+358 50 000 0000",
  "END:VCARD",
  "BEGIN:VCARD",
  "VERSION:3.0",
  "N:;;;;",
  "ORG:Esimerkki Oy\\, Helsinki;Myynti",
  "item1.ADR;type=WORK;type=pref:PL 123;;;Helsinki;;00101;Suomi",
  "END:VCARD",
]);

describe("parseVcards", () => {
  it("recognises vCard text", () => {
    expect(looksLikeVcard(iphone)).toBe(true);
    expect(looksLikeVcard("Matti\nEsimerkkikatu 1")).toBe(false);
  });

  it("reads an iPhone export: preferred address, labels, contacts without address", () => {
    const labels = { home: "Koti", work: "Työ", other: "Muu" };
    const r = parseVcards(iphone, (k) => labels[k]);
    expect(r.withoutAddress).toEqual(["Ville Ilman osoitetta"]);
    expect(r.addresses).toHaveLength(2);
    const [matti, company] = r.addresses;
    expect(matti.id).toBe("vcard-0F1E2D3C-AAAA-BBBB-CCCC-123456789ABC");
    expect(formatAddress(matti, "FI")).toEqual(["Matti Meikäläinen", "Esimerkkikatu 1 A 2", "00100 HELSINKI"]);
    expect(matti.alternatives?.map((a) => a.label)).toEqual(["Työ", "Koti", "Mökki", "Muu"]);
    expect(matti.altIndex).toBe(1);
    expect(formatAddress(chooseAlternative(matti, 2), "FI")).toEqual(["Matti Meikäläinen", "Mökkitie 12", "41800 KORPILAHTI"]);
    // Escaped comma kept; a company-only contact is named by its organisation.
    expect(formatAddress(company, "FI")).toEqual(["Esimerkki Oy, Helsinki", "PL 123", "00101 HELSINKI"]);
  });

  it("reads a Google Contacts export with a foreign address", () => {
    const google = crlf([
      "BEGIN:VCARD",
      "VERSION:3.0",
      "FN:Anna Svensson",
      "N:Svensson;Anna;;;",
      "ADR;TYPE=HOME:;;Storgatan 5;Stockholm;;111 22;Sweden",
      "END:VCARD",
    ]);
    const [anna] = parseVcards(google).addresses;
    expect(anna.countryCode).toBe("SE");
    expect(formatAddress(anna, "FI")).toEqual(["Anna Svensson", "Storgatan 5", "111 22 STOCKHOLM", "SWEDEN"]);
  });

  it("reads vCard 2.1 with quoted-printable UTF-8, bare types and soft line breaks", () => {
    const outlook = [
      "BEGIN:VCARD",
      "VERSION:2.1",
      "N;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:Mustermann;Erika",
      "FN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:Erika Mustermann",
      "ADR;HOME;ENCODING=QUOTED-PRINTABLE;CHARSET=UTF-8:;;Hauptstra=C3=9Fe 1;Ber=",
      "lin;;10115;Deutschland",
      "END:VCARD",
    ].join("\n");
    const [erika] = parseVcards(outlook).addresses;
    expect(erika.street).toBe("Hauptstraße 1");
    expect(erika.city).toBe("Berlin");
    expect(erika.countryCode).toBe("DE");
  });

  it("unfolds long lines and builds the name from N when FN is missing (vCard 4.0)", () => {
    const v4 = crlf([
      "BEGIN:VCARD",
      "VERSION:4.0",
      "N:Silva;Maria;;Dr.;",
      "ADR;TYPE=work:;;Rua Augusta 100\\, 2º Esq.;Lis",
      " boa;;1100-053;Portugal",
      "ADR;TYPE=home;PREF=1:;;Rua do Ouro 5;Porto;;4000-001;Portugal",
      "END:VCARD",
    ]);
    const [maria] = parseVcards(v4).addresses;
    expect(maria.name).toBe("Dr. Maria Silva");
    expect(maria.city).toBe("Porto");
    expect(maria.alternatives?.[0].fields.street).toBe("Rua Augusta 100, 2º Esq.");
    expect(maria.alternatives?.[0].fields.city).toBe("Lisboa");
  });

  it("gives a contact without UID the same id every time", () => {
    const card = crlf(["BEGIN:VCARD", "VERSION:3.0", "FN:B", "ADR:;;Katu 2;Turku;;20100;", "END:VCARD"]);
    expect(parseVcards(card).addresses[0].id).toBe(parseVcards(card).addresses[0].id);
  });

  it("gives every address its own id even when a contact appears twice", () => {
    const one = crlf(["BEGIN:VCARD", "VERSION:3.0", "FN:A", "UID:x", "ADR:;;Katu 1;Turku;;20100;", "END:VCARD"]);
    const r = parseVcards(one + one);
    expect(new Set(r.addresses.map((a) => a.id)).size).toBe(2);
  });
});

describe("pickedToAddresses", () => {
  it("maps contacts from the phone's contact picker", () => {
    const r = pickedToAddresses([
      {
        name: ["Liisa Virtanen"],
        address: [
          { addressLine: ["Koivukuja 7"], postalCode: "33100", city: "Tampere", country: "FI" },
          { addressLine: ["Mökkitie 1"], postalCode: "41800", city: "Korpilahti", country: "FI" },
        ],
      },
      { name: ["Ei Osoitetta"], address: [] },
      {
        name: [],
        address: [{ addressLine: ["10 Downing Street"], postalCode: "SW1A 2AA", city: "London", country: "GB", recipient: "Jane Smith" }],
      },
    ]);
    expect(r.withoutAddress).toEqual(["Ei Osoitetta"]);
    expect(r.addresses).toHaveLength(2);
    expect(formatAddress(r.addresses[0], "FI")).toEqual(["Liisa Virtanen", "Koivukuja 7", "33100 TAMPERE"]);
    expect(r.addresses[0].alternatives?.map((a) => a.label)).toEqual(["Tampere", "Korpilahti"]);
    expect(formatAddress(r.addresses[1], "FI")).toEqual(["Jane Smith", "10 Downing Street", "LONDON SW1A 2AA", "UNITED KINGDOM"]);
  });
});
