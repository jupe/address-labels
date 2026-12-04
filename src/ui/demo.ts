import { emptyAddress, type Address } from "../core/address";

/** Made-up addresses for trying the app without signing in. */
export function demoAddresses(): Address[] {
  const d = (id: string, p: Partial<Address>) => emptyAddress({ id: `demo-${id}`, source: "demo", ...p });
  return [
    d("1", { name: "Matti Meikäläinen", street: "Esimerkkikatu 1 A 2", postalCode: "00100", city: "Helsinki" }),
    d("2", { name: "Liisa ja Pekka Virtanen", street: "Koivukuja 7", postalCode: "33100", city: "Tampere" }),
    d("3", { name: "Perhe Äijälä-Österberg", street: "Pitkäkuja 123 B 45", postalCode: "90100", city: "Oulu" }),
    d("4", { name: "Anna Svensson", street: "Storgatan 5", postalCode: "111 22", city: "Stockholm", country: "Sweden", countryCode: "SE" }),
    d("5", { name: "Mummo ja Ukki", street: "Mökkitie 12", postalCode: "41800", city: "Korpilahti" }),
    d("6", { name: "Esimerkki Oy / Johanna Laine", street: "PL 123", postalCode: "00101", city: "Helsinki" }),
    d("7", { name: "John Smith", street: "10 Downing Street", city: "London", postalCode: "SW1A 2AA", country: "United Kingdom", countryCode: "GB" }),
  ];
}
