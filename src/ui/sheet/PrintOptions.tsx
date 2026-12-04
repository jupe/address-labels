import { bytesToBase64, checkFont } from "../../core/pdf";
import { LINE_SPACINGS, type FontFamily, type RenderOptions } from "../../core/plan";
import { pickFile } from "../files";
import { CUSTOM_FONT_CSS, fontStack } from "../fonts";
import { useI18n } from "../../i18n";
import { Button, Field, NumField, Toggle } from "../kit";
import { useApp } from "../state";
import { CountrySelect } from "../CountrySelect";

const MAX_FONT_MB = 2;

export function PrintOptions() {
  const { t } = useI18n();
  const { settings, updateSettings, customFont, setCustomFont, notify } = useApp();
  const o = settings.options;
  const set = (patch: Partial<RenderOptions>) => updateSettings({ options: { ...o, ...patch } });
  const family: FontFamily = o.fontFamily === "custom" && !customFont ? "helvetica" : o.fontFamily;

  async function uploadFont() {
    const file = await pickFile(".ttf,font/ttf,font/sfnt,application/x-font-ttf");
    if (!file) return;
    if (file.size > MAX_FONT_MB * 1024 * 1024) return notify("error", t("font.tooBig", { max: MAX_FONT_MB }));
    const bytes = new Uint8Array(await file.arrayBuffer());
    const check = checkFont(bytes);
    if (check !== "ok") return notify("error", t(check === "notTrueType" ? "font.notTrueType" : "font.unreadable"));
    const name = file.name.replace(/\.(ttf)$/i, "");
    if (!setCustomFont({ name, data: bytesToBase64(bytes) })) return notify("error", t("font.storageFull"));
    set({ fontFamily: "custom" });
    notify("ok", t("font.loaded", { name }));
  }

  function removeFont() {
    setCustomFont(null);
    if (o.fontFamily === "custom") set({ fontFamily: "helvetica" });
  }
  return (
    <div class="options">
      <fieldset>
        <legend>{t("opts.sheetUse")}</legend>
        <NumField
          label={t("opts.skip")}
          integer
          min={0}
          value={o.skip}
          suffix={t("opts.labelsUnit")}
          hint={t("opts.skipHint")}
          width="9em"
          onChange={(v) => set({ skip: v ?? 0 })}
        />
        <NumField
          label={t("opts.copies")}
          integer
          min={1}
          value={o.copies}
          onChange={(v) => set({ copies: Math.max(1, v ?? 1) })}
          width="6em"
        />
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
        <Field label={t("opts.font")}>
          <select
            class="font-select"
            value={family}
            style={{ fontFamily: fontStack(family, !!customFont) }}
            onChange={(e) => set({ fontFamily: (e.target as HTMLSelectElement).value as FontFamily })}
          >
            {(["helvetica", "times", "courier"] as const).map((f) => (
              <option key={f} value={f} style={{ fontFamily: fontStack(f, false) }}>
                {t(`font.${f}`)}
              </option>
            ))}
            {customFont && (
              <option value="custom" style={{ fontFamily: `"${CUSTOM_FONT_CSS}"` }}>
                {t("font.custom", { name: customFont.name })}
              </option>
            )}
          </select>
        </Field>
        <NumField
          label={t("opts.fontSize")}
          value={o.fontSize}
          suffix="pt"
          hint={t("opts.fontHint")}
          width="6.5em"
          onChange={(v) => set({ fontSize: v ?? 12 })}
        />
        <Field label={t("opts.align")}>
          <select value={o.align} onChange={(e) => set({ align: (e.target as HTMLSelectElement).value as RenderOptions["align"] })}>
            <option value="block">{t("opts.alignBlock")}</option>
            <option value="left">{t("opts.alignLeft")}</option>
            <option value="center">{t("opts.alignCenter")}</option>
          </select>
        </Field>
        <Field label={t("style.lineSpacing")}>
          <select value={String(o.lineSpacing)} onChange={(e) => set({ lineSpacing: Number((e.target as HTMLSelectElement).value) })}>
            {LINE_SPACINGS.map((v, i) => (
              <option key={v} value={String(v)}>
                {t((["style.spacingTight", "style.spacingNormal", "style.spacingRelaxed", "style.spacingAiry"] as const)[i])}
              </option>
            ))}
            {!LINE_SPACINGS.includes(o.lineSpacing as (typeof LINE_SPACINGS)[number]) && (
              <option value={String(o.lineSpacing)}>{o.lineSpacing}</option>
            )}
          </select>
        </Field>
        <div class="field toggle-field">
          <Toggle checked={o.boldName} onChange={(boldName) => set({ boldName })}>
            {t("style.boldName")}
          </Toggle>
          {o.boldName && family === "custom" && <span class="field-hint">{t("style.boldCustomHint")}</span>}
        </div>
        <div class="font-own">
          <span class="row wrap">
            <Button size="sm" icon="upload" onClick={uploadFont}>
              {t(customFont ? "font.replace" : "font.upload")}
            </Button>
            {customFont && (
              <Button size="sm" variant="ghost" class="danger" icon="trash" onClick={removeFont}>
                {t("font.remove")}
              </Button>
            )}
          </span>
          <p class="hint">{t("font.hint")}</p>
        </div>
        <Field label={t("opts.home")} hint={t("opts.homeHint")}>
          <CountrySelect value={o.homeCountry} onChange={(homeCountry) => set({ homeCountry })} />
        </Field>
      </fieldset>
      <fieldset>
        <legend>{t("style.sender")}</legend>
        <Field label={t("style.senderLabel")} hint={t("style.senderHint")} class="grow-field">
          <input
            type="text"
            value={o.sender}
            maxLength={200}
            placeholder={t("style.senderPlaceholder")}
            onInput={(e) => set({ sender: (e.target as HTMLInputElement).value })}
          />
        </Field>
      </fieldset>
      <fieldset>
        <legend>{t("opts.alignment")}</legend>
        <NumField
          label={t("opts.offsetX")}
          value={o.offsetX}
          suffix="mm"
          hint={t("opts.offsetXHint")}
          width="7em"
          onChange={(v) => set({ offsetX: v ?? 0 })}
        />
        <NumField
          label={t("opts.offsetY")}
          value={o.offsetY}
          suffix="mm"
          hint={t("opts.offsetYHint")}
          width="7em"
          onChange={(v) => set({ offsetY: v ?? 0 })}
        />
        <p class="hint">{t("opts.alignmentHint")}</p>
      </fieldset>
    </div>
  );
}
