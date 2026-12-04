import { useMemo, useState } from "preact/hooks";
import { addressIssues, chooseAlternative, countryCodeOf, formatAddress, type Address } from "../../core/address";
import { countryName, countryOptions, flagEmoji } from "../../core/countries";
import { useI18n, type Key } from "../../i18n";
import { Icon } from "../icons";
import { Button, Dialog, Field, focusOnce, Toggle } from "../kit";

export function AddressDialog({
  address,
  isNew,
  original,
  homeCountry,
  onSave,
  onDelete,
  onSeparate,
  onClose,
}: {
  address: Address;
  isNew: boolean;
  /** Unedited version from Google, to offer "restore". */
  original?: Address | null;
  homeCountry: string;
  onSave: (a: Address) => void;
  onDelete: () => void;
  /** Split a combined household label back into its people. */
  onSeparate?: () => void;
  onClose: () => void;
}) {
  const { t, lang } = useI18n();
  const [a, setA] = useState<Address>(() => ({ ...address }));
  const [free, setFree] = useState(() => !!address.lines?.length);
  const [freeText, setFreeText] = useState(() => (address.lines?.length ? address.lines : formatAddress(address, homeCountry)).join("\n"));
  const countries = useMemo(() => countryOptions(lang), [lang]);

  const set = (patch: Partial<Address>) => setA({ ...a, ...patch });
  const draft: Address = free
    ? {
        ...a,
        lines: freeText
          .split("\n")
          .map((l) => l.trim())
          .filter(Boolean),
      }
    : { ...a, lines: undefined };
  const preview = formatAddress(draft, homeCountry);
  const issues = addressIssues(draft, homeCountry);
  const code = countryCodeOf(a);

  const alts = address.alternatives;
  function chooseAlt(i: number) {
    const next = chooseAlternative(a, i);
    setA(next);
    setFree(!!next.lines?.length);
    setFreeText((next.lines?.length ? next.lines : formatAddress(next, homeCountry)).join("\n"));
  }

  function switchFree(on: boolean) {
    if (on) setFreeText(formatAddress({ ...a, lines: undefined }, homeCountry).join("\n"));
    setFree(on);
  }

  function save() {
    const out = { ...draft };
    if (free) out.name = out.lines?.[0] ?? out.name;
    else {
      out.countryCode = code;
      if (code === homeCountry) out.country = "";
    }
    onSave(out);
  }

  return (
    <Dialog
      open
      title={isNew ? t("edit.titleNew") : t("edit.titleEdit")}
      onClose={onClose}
      footer={
        <>
          {!isNew && (
            <Button variant="danger" icon="trash" onClick={() => confirm(t("edit.deleteConfirm")) && onDelete()}>
              {t("common.delete")}
            </Button>
          )}
          {original && (
            <Button
              variant="ghost"
              icon="refresh"
              onClick={() => {
                setA({ ...original });
                setFree(false);
              }}
            >
              {t("edit.restore")}
            </Button>
          )}
          <span class="grow" />
          <Button variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button variant="primary" icon="check" disabled={!preview.length} onClick={save}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <form
        class="address-form"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) save();
        }}
      >
        <div class="form-main">
          {alts && alts.length > 1 && (
            <div class="field">
              <span class="field-label">{t("alt.choose", { n: alts.length })}</span>
              <div class="segmented wrap" role="radiogroup" aria-label={t("alt.choose", { n: alts.length })}>
                {alts.map((x, i) => (
                  <label key={i} class={i === a.altIndex ? "on" : ""}>
                    <input type="radio" name="alt" checked={i === a.altIndex} onChange={() => chooseAlt(i)} />
                    <Icon name="home" size={14} />
                    {x.label}
                    <span class="muted small">{x.fields.city || x.fields.lines?.at(-1) || ""}</span>
                  </label>
                ))}
              </div>
              <span class="field-hint">{t("alt.hint")}</span>
            </div>
          )}
          <Toggle checked={free} onChange={switchFree}>
            {t("edit.freeText")}
          </Toggle>
          {free ? (
            <Field label={t("edit.onLabel")} hint={t("edit.freeTextHint")}>
              <textarea rows={6} value={freeText} ref={focusOnce} onInput={(e) => setFreeText((e.target as HTMLTextAreaElement).value)} />
            </Field>
          ) : (
            <div class="form-grid">
              <Field label={t("field.name")} class="span-2">
                <input
                  type="text"
                  value={a.name}
                  ref={focusOnce}
                  autoComplete="off"
                  onInput={(e) => set({ name: (e.target as HTMLInputElement).value })}
                />
              </Field>
              <Field label={t("field.street")} class="span-2">
                <textarea rows={2} value={a.street} onInput={(e) => set({ street: (e.target as HTMLTextAreaElement).value })} />
              </Field>
              <Field
                label={
                  <>
                    {t("field.street2")} <span class="muted">({t("common.optional")})</span>
                  </>
                }
                class="span-2"
              >
                <input type="text" value={a.extended} onInput={(e) => set({ extended: (e.target as HTMLInputElement).value })} />
              </Field>
              <Field label={t("field.postalCode")}>
                <input
                  type="text"
                  value={a.postalCode}
                  autoComplete="off"
                  onInput={(e) => set({ postalCode: (e.target as HTMLInputElement).value })}
                />
              </Field>
              <Field label={t("field.city")}>
                <input type="text" value={a.city} onInput={(e) => set({ city: (e.target as HTMLInputElement).value })} />
              </Field>
              <Field
                label={
                  <>
                    {t("field.region")} <span class="muted">({t("common.optional")})</span>
                  </>
                }
              >
                <input type="text" value={a.region} onInput={(e) => set({ region: (e.target as HTMLInputElement).value })} />
              </Field>
              <Field
                label={t("field.country")}
                hint={
                  a.country.trim() ? (
                    code ? (
                      <span class="ok">
                        {flagEmoji(code)} {t("edit.countryRecognised", { country: countryName(code, lang) })}
                      </span>
                    ) : (
                      <span class="error">{t("issue.unknownCountry")}</span>
                    )
                  ) : (
                    t("edit.countryHint")
                  )
                }
              >
                <input
                  type="text"
                  list="country-list"
                  value={a.country || (a.countryCode && a.countryCode !== homeCountry ? countryName(a.countryCode, lang) : "")}
                  onInput={(e) => set({ country: (e.target as HTMLInputElement).value, countryCode: "" })}
                />
                <datalist id="country-list">
                  {countries.map((c) => (
                    <option key={c.code} value={c.name} />
                  ))}
                </datalist>
              </Field>
            </div>
          )}
        </div>

        <aside class="form-side">
          <span class="field-label">{t("edit.onLabel")}</span>
          <div class="mini-label">{preview.length ? preview.map((l, i) => <div key={i}>{l}</div>) : <span class="muted">—</span>}</div>
          {issues.length > 0 && (
            <ul class="issues">
              {issues.map((i) => (
                <li key={i}>{t(`issue.${i}` as Key)}</li>
              ))}
            </ul>
          )}
          {address.source === "google" && <p class="hint">{t("edit.onlyThisList")}</p>}
          {!!address.members?.length && (
            <div class="household-info">
              <p class="hint">
                <Icon name="users" size={14} /> {t("household.madeFrom", { names: address.members.map((m) => m.name).join(", ") })}
              </p>
              {onSeparate && (
                <Button size="sm" variant="ghost" icon="users" onClick={onSeparate}>
                  {t("household.separate")}
                </Button>
              )}
            </div>
          )}
        </aside>
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
