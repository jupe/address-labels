import type { RenderOptions } from "../../core/plan";
import { useI18n } from "../../i18n";
import { Button, Field, NumField } from "../kit";
import { useApp } from "../state";
import { CountrySelect } from "../CountrySelect";

export function PrintOptions() {
  const { t } = useI18n();
  const { settings, updateSettings } = useApp();
  const o = settings.options;
  const set = (patch: Partial<RenderOptions>) => updateSettings({ options: { ...o, ...patch } });
  return (
    <div class="options">
      <fieldset>
        <legend>{t("opts.sheetUse")}</legend>
        <NumField label={t("opts.skip")} integer min={0} value={o.skip} suffix={t("opts.labelsUnit")} hint={t("opts.skipHint")} width="9em" onChange={(v) => set({ skip: v ?? 0 })} />
        <NumField label={t("opts.copies")} integer min={1} value={o.copies} onChange={(v) => set({ copies: Math.max(1, v ?? 1) })} width="6em" />
        {o.usedSlots.length > 0 && (
          <div class="field">
            <span class="field-label">{t("opts.used")}</span>
            <span class="row">
              <strong>{o.usedSlots.length}</strong>
              <Button variant="ghost" size="sm" onClick={() => set({ usedSlots: [] })}>
                {t("opts.clear")}
              </Button>
            </span>
          </div>
        )}
      </fieldset>
      <fieldset>
        <legend>{t("opts.text")}</legend>
        <NumField label={t("opts.fontSize")} value={o.fontSize} suffix="pt" hint={t("opts.fontHint")} width="6.5em" onChange={(v) => set({ fontSize: v ?? 11 })} />
        <Field label={t("opts.align")}>
          <select value={o.align} onChange={(e) => set({ align: (e.target as HTMLSelectElement).value as RenderOptions["align"] })}>
            <option value="block">{t("opts.alignBlock")}</option>
            <option value="left">{t("opts.alignLeft")}</option>
            <option value="center">{t("opts.alignCenter")}</option>
          </select>
        </Field>
        <Field label={t("opts.home")} hint={t("opts.homeHint")}>
          <CountrySelect value={o.homeCountry} onChange={(homeCountry) => set({ homeCountry })} />
        </Field>
      </fieldset>
      <fieldset>
        <legend>{t("opts.alignment")}</legend>
        <NumField label={t("opts.offsetX")} value={o.offsetX} suffix="mm" hint={t("opts.offsetXHint")} width="7em" onChange={(v) => set({ offsetX: v ?? 0 })} />
        <NumField label={t("opts.offsetY")} value={o.offsetY} suffix="mm" hint={t("opts.offsetYHint")} width="7em" onChange={(v) => set({ offsetY: v ?? 0 })} />
        <p class="hint">{t("opts.alignmentHint")}</p>
      </fieldset>
    </div>
  );
}
