import type { Address } from "../core/address";
import { countryName, flagEmoji } from "../core/countries";
import { summarizeStamps, type StampSettings, type Zone, type ZoneSettings } from "../core/stamps";
import { useI18n, type Key } from "../i18n";
import { CountrySelect } from "./CountrySelect";
import { Icon } from "./icons";
import { Card, Disclosure, Field, NumField, Toggle } from "./kit";
import { useApp } from "./state";

const CURRENCIES = ["EUR", "USD", "GBP", "SEK", "NOK", "DKK", "CHF", "PLN", "BRL", "CAD", "AUD"];

export function StampsCard({ recipients }: { recipients: Address[] }) {
  const { t, lang, money } = useI18n();
  const { settings, updateSettings } = useApp();
  const s = settings.stamps;
  const home = settings.options.homeCountry;
  const summary = summarizeStamps(recipients, home, s);
  const setStamps = (patch: Partial<StampSettings>) => updateSettings({ stamps: { ...s, ...patch } });
  const setZone = (z: keyof StampSettings["zones"], patch: Partial<ZoneSettings>) =>
    setStamps({ zones: { ...s.zones, [z]: { ...s.zones[z], ...patch } } });
  const zoneLabel = (z: Zone) => t(z === "world" && !s.splitInternational ? "zone.international" : (`zone.${z}` as Key));

  return (
    <Card title={t("stamps.title")} icon="stamp" class="stamps-card">
      {!recipients.length ? (
        <p class="muted">{t("stamps.none")}</p>
      ) : (
        <>
          <div class="stamp-hero">
            <div class="stamp-big">
              <Icon name="stamp" size={18} />
              <span>{summary.totalToBuy}</span>
            </div>
            <div>
              <strong>{t("stamps.need", { n: summary.totalToBuy })}</strong>
              <span class="muted">
                {t("stamps.forRecipients", { n: recipients.length })}
                {summary.totalCost != null && (
                  <>
                    {" "}
                    · {t("stamps.total")} {money(summary.totalCost, s.currency)}
                  </>
                )}
              </span>
            </div>
          </div>

          <ul class="zones">
            {summary.rows.map((r) => (
              <li key={r.zone} class={r.items ? "" : "empty"}>
                <div class="zone-name">
                  <strong>{zoneLabel(r.zone)}</strong>
                  <span class="muted small">{t("stamps.recipients", { n: r.items })}</span>
                </div>
                <div class="zone-count">
                  <span class="big">{r.bought}</span>
                  <span class="muted small">
                    {t("stamps.toBuy")}
                    {r.packs != null && r.items > 0 && <> {t("stamps.packs", { n: r.packs })}</>}
                    {r.cost != null && r.items > 0 && <> · {money(r.cost, s.currency)}</>}
                  </span>
                </div>
              </li>
            ))}
          </ul>

          {summary.unknown > 0 && (
            <p class="callout warn small">
              <Icon name="alert" size={15} /> {t("stamps.unknown", { n: summary.unknown })}
            </p>
          )}

          {summary.countries.length > 1 && (
            <div class="country-chips" aria-label={t("stamps.byCountry")}>
              {summary.countries.map((c) => (
                <span key={c.code} class="country-chip" title={c.code === "??" ? t("issue.unknownCountry") : countryName(c.code, lang)}>
                  {c.code === "??" ? "?" : flagEmoji(c.code)} {c.code === "??" ? "" : countryName(c.code, lang)} <strong>{c.count}</strong>
                </span>
              ))}
            </div>
          )}
        </>
      )}

      <Disclosure title={t("stamps.details")} icon="sliders" defaultOpen>
        <div class="stack">
          <div class="row wrap">
            <Field label={t("opts.home")}>
              <CountrySelect value={home} onChange={(homeCountry) => updateSettings({ options: { ...settings.options, homeCountry } })} />
            </Field>
            <Field label={t("stamps.currency")}>
              <select value={s.currency} onChange={(e) => setStamps({ currency: (e.target as HTMLSelectElement).value })}>
                {[...new Set([s.currency, ...CURRENCIES])].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
          </div>
          <Toggle checked={s.splitInternational} onChange={(splitInternational) => setStamps({ splitInternational })}>
            {t("stamps.split")}
          </Toggle>
          {summary.rows.map((r) => {
            const z = s.zones[r.zone];
            return (
              <fieldset key={r.zone}>
                <legend>{zoneLabel(r.zone)}</legend>
                <NumField
                  label={t("stamps.perItem")}
                  integer
                  min={1}
                  value={z.perItem}
                  width="5.5em"
                  onChange={(v) => setZone(r.zone, { perItem: Math.max(1, v ?? 1) })}
                />
                <NumField
                  label={t("stamps.owned")}
                  integer
                  min={0}
                  value={z.owned}
                  width="5.5em"
                  onChange={(v) => setZone(r.zone, { owned: Math.max(0, v ?? 0) })}
                />
                <NumField
                  label={t("stamps.packSize")}
                  integer
                  min={1}
                  value={z.packSize}
                  placeholder="–"
                  width="5.5em"
                  onChange={(v) => setZone(r.zone, { packSize: v })}
                />
                <NumField
                  label={t("stamps.price")}
                  min={0}
                  value={z.price}
                  placeholder="–"
                  suffix={s.currency}
                  width="8em"
                  onChange={(v) => setZone(r.zone, { price: v })}
                />
              </fieldset>
            );
          })}
          <p class="hint">{t("stamps.disclaimer")}</p>
        </div>
      </Disclosure>
    </Card>
  );
}
