import type { RenderOptions } from "../core/plan";
import { NumField } from "./fields";

interface Props {
  options: RenderOptions;
  onChange: (o: RenderOptions) => void;
}

const COUNTRIES: [string, string][] = [
  ["FI", "Suomi"],
  ["SE", "Ruotsi"],
  ["NO", "Norja"],
  ["DK", "Tanska"],
  ["EE", "Viro"],
  ["DE", "Saksa"],
  ["GB", "Iso-Britannia"],
  ["US", "Yhdysvallat"],
];

export function OptionsPanel({ options: o, onChange }: Props) {
  const set = (patch: Partial<RenderOptions>) => onChange({ ...o, ...patch });
  return (
    <div class="options">
      <fieldset>
        <legend>Arkin käyttö</legend>
        <NumField label="Ohita alusta" integer value={o.skip} suffix="tarraa" onChange={(v) => set({ skip: v ?? 0 })} hint="Osittain käytetty arkki: jätä näin monta ensimmäistä tarraa tyhjäksi" />
        <NumField label="Kopioita / osoite" integer value={o.copies} suffix="kpl" onChange={(v) => set({ copies: Math.max(1, v ?? 1) })} />
        {o.usedSlots.length > 0 && (
          <div class="field">
            <span class="field-label">Käytetyiksi merkityt</span>
            <span class="row">
              {o.usedSlots.length} kpl
              <button class="btn ghost small" onClick={() => set({ usedSlots: [] })}>
                Tyhjennä
              </button>
            </span>
          </div>
        )}
      </fieldset>
      <fieldset>
        <legend>Teksti</legend>
        <NumField label="Fonttikoko (enint.)" value={o.fontSize} suffix="pt" onChange={(v) => set({ fontSize: v ?? 11 })} hint="Teksti pienenee automaattisesti, jos se ei mahdu" />
        <label class="field">
          <span class="field-label">Tasaus</span>
          <select value={o.align} onChange={(e) => set({ align: (e.target as HTMLSelectElement).value as RenderOptions["align"] })}>
            <option value="block">Keskitetty lohko</option>
            <option value="left">Vasen</option>
            <option value="center">Keskitetyt rivit</option>
          </select>
        </label>
        <label class="field">
          <span class="field-label">Lähtömaa</span>
          <select value={o.homeCountry} onChange={(e) => set({ homeCountry: (e.target as HTMLSelectElement).value })} title="Maa jätetään pois kotimaan osoitteista">
            {COUNTRIES.map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </fieldset>
      <fieldset>
        <legend>Tulostimen kohdistus</legend>
        <NumField label="Siirto X" value={o.offsetX} suffix="mm" onChange={(v) => set({ offsetX: v ?? 0 })} hint="+ siirtää tulostetta oikealle" />
        <NumField label="Siirto Y" value={o.offsetY} suffix="mm" onChange={(v) => set({ offsetY: v ?? 0 })} hint="+ siirtää tulostetta alas" />
        <p class="hint">Tulosta kalibrointisivu tavalliselle paperille ja vertaa tarra-arkkiin valoa vasten. Korjaa siirrolla, jos kohdistus heittää.</p>
      </fieldset>
    </div>
  );
}
