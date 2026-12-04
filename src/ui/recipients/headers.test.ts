import { expect, it } from "vitest";
import { guessField } from "../../core/importer";
import { LANGUAGES, makeT } from "../../i18n";
import { csvHeaders } from "./headers";

it("our own CSV headings are recognised again in every language", () => {
  const expected = {
    name: "name",
    street: "street",
    extended: "street2",
    poBox: "poBox",
    postalCode: "postalCode",
    city: "city",
    region: "region",
    country: "country",
    countryCode: "country",
  };
  for (const { code } of LANGUAGES) {
    const h = csvHeaders(makeT(code));
    for (const [k, field] of Object.entries(expected))
      expect(guessField(h[k as keyof typeof h]), `${code}: ${h[k as keyof typeof h]}`).toBe(field);
  }
});
