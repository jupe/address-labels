import type { T } from "../../i18n";

/** CSV column headings in the UI language (the importer recognises all languages). */
export function csvHeaders(t: T) {
  return {
    name: t("field.name"),
    street: t("field.street"),
    extended: t("field.street2"),
    poBox: t("field.poBox"),
    postalCode: t("field.postalCode"),
    city: t("field.city"),
    region: t("field.region"),
    country: t("field.country"),
    countryCode: `${t("field.country")} ISO`,
  };
}
