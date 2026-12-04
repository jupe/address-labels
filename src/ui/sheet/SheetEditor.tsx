import { marginLeft, marginTop, slugify, validateLayout, DEFAULT_PADDING, type Layout } from "../../core/layout";
import { PRESETS } from "../../core/presets";
import { useI18n, type Key } from "../../i18n";
import { Button, Field, NumField } from "../kit";

export function SheetEditor({
  draft,
  isNew,
  existingIds,
  onChange,
  onSave,
  onCancel,
}: {
  draft: Layout;
  isNew: boolean;
  existingIds: string[];
  onChange: (l: Layout) => void;
  onSave: (l: Layout) => void;
  onCancel: () => void;
}) {
  const { t, num } = useI18n();
  const errors = validateLayout(draft);
  const set = (patch: Partial<Layout>) => onChange({ ...draft, ...patch });
  const autoLeft = draft.marginLeft == null;
  const autoTop = draft.marginTop == null;
  const mm = (n: number) => num(n, 1);
  const round = (n: number) => Math.round(n * 100) / 100;

  function save() {
    if (errors.length) return;
    let id = draft.id;
    if (isNew || !id) {
      const base = slugify(draft.name);
      id = base;
      for (let i = 2; existingIds.includes(id) || PRESETS.some((p) => p.id === id); i++) id = `${base}-${i}`;
    }
    onSave({ ...draft, id, builtin: false });
  }

  return (
    <div class="sheet-editor">
      <div class="row">
        <Field label={t("editor.name")} class="grow">
          <input type="text" value={draft.name} onInput={(e) => set({ name: (e.target as HTMLInputElement).value })} />
        </Field>
        <Field label={t("editor.paper")}>
          <select value={draft.page} onChange={(e) => set({ page: (e.target as HTMLSelectElement).value as Layout["page"] })}>
            <option value="A4">A4</option>
            <option value="Letter">US Letter</option>
          </select>
        </Field>
      </div>

      <fieldset>
        <legend>{t("editor.grid")}</legend>
        <NumField label={t("editor.cols")} integer min={1} value={draft.cols} onChange={(v) => set({ cols: v ?? 0 })} width="5.5em" />
        <NumField label={t("editor.rows")} integer min={1} value={draft.rows} onChange={(v) => set({ rows: v ?? 0 })} width="5.5em" />
        <NumField label={t("editor.labelW")} value={draft.labelWidth} suffix="mm" onChange={(v) => set({ labelWidth: v ?? 0 })} />
        <NumField label={t("editor.labelH")} value={draft.labelHeight} suffix="mm" onChange={(v) => set({ labelHeight: v ?? 0 })} />
      </fieldset>

      <fieldset>
        <legend>{t("editor.spacing")}</legend>
        <NumField label={t("editor.hGap")} value={draft.hGap ?? 0} suffix="mm" onChange={(v) => set({ hGap: v ?? 0 })} />
        <NumField label={t("editor.vGap")} value={draft.vGap ?? 0} suffix="mm" onChange={(v) => set({ vGap: v ?? 0 })} />
        <div class="field-pair">
          <NumField
            label={t("editor.left")}
            value={autoLeft ? round(marginLeft(draft)) : draft.marginLeft}
            suffix="mm"
            disabled={autoLeft}
            onChange={(v) => set({ marginLeft: v })}
          />
          <label class="check small">
            <input
              type="checkbox"
              checked={autoLeft}
              onChange={(e) => set({ marginLeft: (e.target as HTMLInputElement).checked ? null : round(marginLeft(draft)) })}
            />
            {t("editor.center")}
          </label>
        </div>
        <div class="field-pair">
          <NumField
            label={t("editor.top")}
            value={autoTop ? round(marginTop(draft)) : draft.marginTop}
            suffix="mm"
            disabled={autoTop}
            onChange={(v) => set({ marginTop: v })}
          />
          <label class="check small">
            <input
              type="checkbox"
              checked={autoTop}
              onChange={(e) => set({ marginTop: (e.target as HTMLInputElement).checked ? null : round(marginTop(draft)) })}
            />
            {t("editor.center")}
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>{t("editor.text")}</legend>
        <NumField
          label={t("editor.padding")}
          value={draft.padding ?? DEFAULT_PADDING}
          suffix="mm"
          hint={t("editor.paddingHint")}
          onChange={(v) => set({ padding: v ?? 0 })}
        />
        <NumField
          label={t("editor.radius")}
          value={draft.cornerRadius ?? 0}
          suffix="mm"
          hint={t("editor.radiusHint")}
          onChange={(v) => set({ cornerRadius: v ?? 0 })}
        />
      </fieldset>

      <p class="hint">{t("editor.hint")}</p>
      {errors.length > 0 && (
        <ul class="callout error-list">
          {errors.map((e) => (
            <li key={e.code}>
              {t(`layoutErr.${e.code}` as Key, Object.fromEntries(Object.entries(e.params ?? {}).map(([k, v]) => [k, mm(v)])))}
            </li>
          ))}
        </ul>
      )}
      <div class="row">
        <Button variant="primary" icon="check" disabled={errors.length > 0} onClick={save}>
          {isNew ? t("editor.saveNew") : t("editor.saveChanges")}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          {t("common.cancel")}
        </Button>
      </div>
    </div>
  );
}
