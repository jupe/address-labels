import { emptyAddress, type Address } from "../core/address";

/** Made-up addresses for trying the app without signing in. */
export function demoAddresses(): Address[] {
  const d = (id: string, p: Partial<Address>) => emptyAddress({ id: `demo-${id}`, source: "demo", ...p });
  return [
    d("1", { name: "Matti Meikäläinen", street: "Esimerkkikatu 1 A 2", postalCode: "00100", city: "Helsinki", countryCode: "FI" }),
    d("2", { name: "Liisa ja Pekka Virtanen", street: "Koivukuja 7", postalCode: "33100", city: "Tampere", countryCode: "FI" }),
    d("3", { name: "Perhe Äijälä-Österberg", street: "Pitkäkuja 123 B 45", postalCode: "90100", city: "Oulu", countryCode: "FI" }),
    d("4", { name: "Anna Svensson", street: "Storgatan 5", postalCode: "111 22", city: "Stockholm", country: "Sweden", countryCode: "SE" }),
    d("5", {
      name: "Mummo ja Ukki",
      street: "Rantakatu 4 B 12",
      postalCode: "40100",
      city: "Jyväskylä",
      countryCode: "FI",
      // A contact with two addresses: choose which one goes on the label.
      alternatives: [
        {
          label: "Koti",
          fields: {
            street: "Rantakatu 4 B 12",
            extended: "",
            poBox: "",
            postalCode: "40100",
            city: "Jyväskylä",
            region: "",
            country: "",
            countryCode: "FI",
          },
        },
        {
          label: "Mökki",
          fields: {
            street: "Mökkitie 12",
            extended: "",
            poBox: "",
            postalCode: "41800",
            city: "Korpilahti",
            region: "",
            country: "",
            countryCode: "FI",
          },
        },
      ],
      altIndex: 0,
    }),
    d("6", { name: "Esimerkki Oy / Johanna Laine", street: "PL 123", postalCode: "00101", city: "Helsinki", countryCode: "FI" }),
    d("7", {
      name: "John Smith",
      street: "10 Downing Street",
      city: "London",
      postalCode: "SW1A 2AA",
      country: "United Kingdom",
      countryCode: "GB",
    }),
    d("8", { name: "Erika Mustermann", street: "Hauptstraße 1", postalCode: "10115", city: "Berlin", countryCode: "DE" }),
    d("9", { name: "Maria Silva", street: "Rua Augusta 100", postalCode: "1100-053", city: "Lisboa", countryCode: "PT" }),
    d("10", {
      name: "Ana Souza",
      street: "Av. Paulista 1000",
      postalCode: "01310-100",
      city: "São Paulo",
      region: "SP",
      countryCode: "BR",
    }),
  ];
}
