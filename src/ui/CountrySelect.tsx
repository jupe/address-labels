import { useMemo } from "preact/hooks";
import { countryOptions, flagEmoji } from "../core/countries";
import { useI18n } from "../i18n";

/** All countries, localized and sorted; a few common ones on top. */
export function CountrySelect({ value, onChange, id }: { value: string; onChange: (code: string) => void; id?: string }) {
  const { lang } = useI18n();
  const all = useMemo(() => countryOptions(lang), [lang]);
  const top = ["FI", "SE", "DE", "AT", "CH", "PT", "BR", "GB", "US"];
  const topItems = top.map((c) => all.find((x) => x.code === c)!).filter(Boolean);
  return (
    <select id={id} value={value} onChange={(e) => onChange((e.target as HTMLSelectElement).value)}>
      {topItems.map((c) => (
        <option key={`top-${c.code}`} value={c.code}>
          {flagEmoji(c.code)} {c.name}
        </option>
      ))}
      <option disabled>──────────</option>
      {all.map((c) => (
        <option key={c.code} value={c.code}>
          {flagEmoji(c.code)} {c.name}
        </option>
      ))}
    </select>
  );
}
