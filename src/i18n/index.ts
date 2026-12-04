import { createContext } from "preact";
import { useContext } from "preact/hooks";
import { de } from "./de";
import { en, type Messages, type Msg } from "./en";
import { fi } from "./fi";
import { pt } from "./pt";

export type Lang = "fi" | "en" | "de" | "pt";
export type Key = keyof Messages;
export type Params = Record<string, string | number>;
export type T = (key: Key, params?: Params) => string;

export const LANGUAGES: { code: Lang; name: string; locale: string }[] = [
  { code: "fi", name: "Suomi", locale: "fi-FI" },
  { code: "en", name: "English", locale: "en-GB" },
  { code: "de", name: "Deutsch", locale: "de-DE" },
  { code: "pt", name: "Português", locale: "pt-PT" },
];

export const DICTIONARIES: Record<Lang, Messages> = { fi, en, de, pt };

export function isLang(x: unknown): x is Lang {
  return typeof x === "string" && x in DICTIONARIES;
}

/** First supported language in the browser's preference list, else English. */
export function detectLang(preferred: readonly string[]): Lang {
  for (const p of preferred) {
    const base = p.toLowerCase().split(/[-_]/)[0];
    if (isLang(base)) return base;
  }
  return "en";
}

export function interpolate(text: string, params?: Params): string {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m));
}

export function makeT(lang: Lang): T {
  const dict = DICTIONARIES[lang];
  const plural = new Intl.PluralRules(lang);
  return (key, params) => {
    const msg: Msg | undefined = dict[key] ?? en[key];
    if (msg === undefined) return key;
    if (typeof msg === "string") return interpolate(msg, params);
    const n = Number(params?.n ?? 0);
    const form = plural.select(n) === "one" ? msg.one : msg.other;
    return interpolate(form, params);
  };
}

export interface I18n {
  lang: Lang;
  locale: string;
  t: T;
  setLang: (lang: Lang | null) => void;
  /** Locale number formatting (decimal comma in fi/de/pt). */
  num: (n: number, maxDigits?: number) => string;
  money: (n: number, currency: string) => string;
}

export function makeI18n(lang: Lang, setLang: (l: Lang | null) => void): I18n {
  const locale = LANGUAGES.find((l) => l.code === lang)!.locale;
  const nf = new Map<number, Intl.NumberFormat>();
  return {
    lang,
    locale,
    t: makeT(lang),
    setLang,
    num: (n, maxDigits = 2) => {
      let f = nf.get(maxDigits);
      if (!f) nf.set(maxDigits, (f = new Intl.NumberFormat(locale, { maximumFractionDigits: maxDigits, useGrouping: false })));
      return f.format(n);
    },
    money: (n, currency) => {
      try {
        return new Intl.NumberFormat(locale, { style: "currency", currency }).format(n);
      } catch {
        return `${n.toFixed(2)} ${currency}`;
      }
    },
  };
}

export const I18nContext = createContext<I18n>(makeI18n("en", () => {}));
export const useI18n = () => useContext(I18nContext);
