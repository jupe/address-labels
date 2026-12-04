/** Country codes, localized names and lookup from free-text country names. */

// ISO 3166-1 alpha-2 (+ XK Kosovo).
export const COUNTRY_CODES = (
  "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ " +
  "CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR " +
  "GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP " +
  "KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT " +
  "MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW " +
  "SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG " +
  "UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW"
).split(" ");

const CODE_SET = new Set(COUNTRY_CODES);

/** Countries usually priced as "Europe" by postal operators. */
export const EUROPE = new Set(
  (
    "AD AL AM AT AX AZ BA BE BG BY CH CY CZ DE DK EE ES FI FO FR GB GE GG GI GR HR HU IE IM IS IT JE " +
    "LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SJ SK SM TR UA VA XK"
  ).split(" "),
);

/** Countries whose postal codes are plain 5-digit numbers (leading zeros matter). */
export const FIVE_DIGIT_POSTCODE = new Set(["FI", "DE", "FR", "IT", "ES", "US", "EE", "HR", "MX", "MY", "TR", "UA"]);

// Languages used to recognise country names typed in free text.
const LOOKUP_LANGS = ["en", "fi", "sv", "de", "pt", "fr", "es", "it", "nl", "da", "nb", "et", "pl"];

const ALIASES: Record<string, string> = {
  usa: "US",
  "u s a": "US",
  "u s": "US",
  "united states of america": "US",
  america: "US",
  yhdysvallat: "US",
  "vereinigte staaten": "US",
  eua: "US",
  "estados unidos da america": "US",
  uk: "GB",
  "u k": "GB",
  england: "GB",
  scotland: "GB",
  wales: "GB",
  "northern ireland": "GB",
  "great britain": "GB",
  britain: "GB",
  englanti: "GB",
  "iso britannia": "GB",
  grossbritannien: "GB",
  holland: "NL",
  hollanti: "NL",
  "czech republic": "CZ",
  tsekki: "CZ",
  "south korea": "KR",
  "etela korea": "KR",
  russia: "RU",
  venaja: "RU",
  ahvenanmaa: "AX",
  aland: "AX",
};

export function normalizeName(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

let lookup: Map<string, string> | null = null;

function buildLookup(): Map<string, string> {
  const map = new Map<string, string>();
  for (const lang of LOOKUP_LANGS) {
    let dn: Intl.DisplayNames;
    try {
      dn = new Intl.DisplayNames([lang], { type: "region" });
    } catch {
      continue;
    }
    for (const code of COUNTRY_CODES) {
      const name = dn.of(code);
      if (name && name !== code) {
        const key = normalizeName(name);
        if (!map.has(key)) map.set(key, code);
      }
    }
  }
  for (const [k, v] of Object.entries(ALIASES)) map.set(normalizeName(k), v);
  return map;
}

/** ISO code for a country written as a code or a name in a common language; "" if unknown. */
export function countryFromText(text: string): string {
  const t = text.trim();
  if (!t) return "";
  if (/^[A-Za-z]{2}$/.test(t) && CODE_SET.has(t.toUpperCase())) return t.toUpperCase();
  lookup ??= buildLookup();
  return lookup.get(normalizeName(t)) ?? "";
}

export function isKnownCode(code: string): boolean {
  return CODE_SET.has(code.toUpperCase());
}

const nameCache = new Map<string, Intl.DisplayNames>();
/** Localized country name, e.g. ("SE", "fi") → "Ruotsi". */
export function countryName(code: string, lang: string): string {
  if (!code) return "";
  let dn = nameCache.get(lang);
  if (!dn) {
    try {
      dn = new Intl.DisplayNames([lang], { type: "region" });
    } catch {
      dn = new Intl.DisplayNames(["en"], { type: "region" });
    }
    nameCache.set(lang, dn);
  }
  try {
    return dn.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

/** All countries sorted by localized name. */
export function countryOptions(lang: string): { code: string; name: string }[] {
  const collator = new Intl.Collator(lang);
  return COUNTRY_CODES.map((code) => ({ code, name: countryName(code, lang) })).sort((a, b) => collator.compare(a.name, b.name));
}

/** Home country guessed from browser locales ("de-AT" → AT, "fi" → FI). */
export function guessHomeCountry(locales: readonly string[]): string {
  const LANG_DEFAULT: Record<string, string> = {
    fi: "FI",
    sv: "SE",
    de: "DE",
    pt: "PT",
    da: "DK",
    nb: "NO",
    no: "NO",
    et: "EE",
    fr: "FR",
    es: "ES",
    it: "IT",
    nl: "NL",
    pl: "PL",
  };
  for (const loc of locales) {
    const region = loc.split(/[-_]/)[1];
    if (region && region.length === 2 && isKnownCode(region)) return region.toUpperCase();
  }
  for (const loc of locales) {
    const lang = loc.split(/[-_]/)[0].toLowerCase();
    if (LANG_DEFAULT[lang]) return LANG_DEFAULT[lang];
  }
  return "FI";
}

export function flagEmoji(code: string): string {
  if (!/^[A-Z]{2}$/i.test(code)) return "";
  return String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}
