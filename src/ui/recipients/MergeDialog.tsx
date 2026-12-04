import { useMemo, useState } from "preact/hooks";
import { formatAddress, type Address } from "../../core/address";
import {
  combineHousehold,
  combineNames,
  dismissSuggestion,
  findSuggestions,
  householdNames,
  keepOne,
  type Suggestion,
} from "../../core/households";
import { useI18n, type Key } from "../../i18n";
import { Icon } from "../icons";
import { Button, Dialog, Field } from "../kit";
import { useApp } from "../state";

/** Household and duplicate suggestions of the current list. */
export function useSuggestions(): Suggestion[] {
  const { list, settings } = useApp();
  const home = settings.options.homeCountry;
  return useMemo(() => findSuggestions(list.addresses, home, list.dismissed), [list.addresses, list.dismissed, home]);
}

/** Review households (one label for everyone at an address) and duplicates. */
export function MergeDialog({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const { list, setList } = useApp();
  const suggestions = useSuggestions();
  const byId = new Map(list.addresses.map((a) => [a.id, a]));
  const pick = (s: Suggestion) => s.ids.map((id) => byId.get(id)!).filter(Boolean);
  const and = t("household.and");
  const households = suggestions.filter((s) => s.kind === "household");

  function combineAll() {
    let l = list;
    for (const s of households) l = combineHousehold(l, s.ids, combineNames(householdNames(pick(s)), and));
    setList(l);
  }

  return (
    <Dialog
      open
      title={t("merge.title")}
      onClose={onClose}
      footer={
        <>
          {households.length > 1 && (
            <Button icon="users" onClick={combineAll}>
              {t("merge.combineAll", { n: households.length })}
            </Button>
          )}
          <span class="grow" />
          <Button variant="primary" onClick={onClose}>
            {t("common.close")}
          </Button>
        </>
      }
    >
      {suggestions.length === 0 ? (
        <p class="merge-done">
          <Icon name="check" size={18} /> {t("merge.allDone")}
        </p>
      ) : (
        <div class="merge-list">
          <p class="muted">{t("merge.intro")}</p>
          {suggestions.map((s) =>
            s.kind === "household" ? (
              <HouseholdCard
                key={s.key}
                people={pick(s)}
                defaultName={combineNames(householdNames(pick(s)), and)}
                onCombine={(name) => setList(combineHousehold(list, s.ids, name))}
                onDismiss={() => setList(dismissSuggestion(list, s.key))}
              />
            ) : (
              <DuplicateCard
                key={s.key}
                entries={pick(s)}
                sameAddress={s.sameAddress}
                sent={list.sent}
                onKeep={(id) => setList(keepOne(list, id, s.ids))}
                onDismiss={() => setList(dismissSuggestion(list, s.key))}
              />
            ),
          )}
        </div>
      )}
    </Dialog>
  );
}

function HouseholdCard({
  people,
  defaultName,
  onCombine,
  onDismiss,
}: {
  people: Address[];
  defaultName: string;
  onCombine: (name: string) => void;
  onDismiss: () => void;
}) {
  const { t } = useI18n();
  const { settings } = useApp();
  const [name, setName] = useState(defaultName);
  const lines = formatAddress(people[0], settings.options.homeCountry).slice(1);
  return (
    <section class="merge-card">
      <header>
        <Icon name="users" size={16} />
        <strong>{t("merge.household", { n: householdNames(people).length })}</strong>
        <span class="muted small">{lines.join(", ")}</span>
      </header>
      <p class="merge-names">{householdNames(people).join(" · ")}</p>
      <Field label={t("merge.nameOnLabel")}>
        <input type="text" value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} />
      </Field>
      <div class="row end">
        <Button variant="ghost" size="sm" onClick={onDismiss}>
          {t("merge.keepSeparate")}
        </Button>
        <Button variant="primary" size="sm" icon="users" disabled={!name.trim()} onClick={() => onCombine(name.trim())}>
          {t("merge.combine")}
        </Button>
      </div>
    </section>
  );
}

const SOURCE_KEYS: Record<string, Key> = {
  google: "source.google",
  file: "source.file",
  paste: "source.paste",
  phone: "source.phone",
  manual: "merge.sourceManual",
  household: "merge.sourceHousehold",
};

function DuplicateCard({
  entries,
  sameAddress,
  sent,
  onKeep,
  onDismiss,
}: {
  entries: Address[];
  sameAddress: boolean;
  sent: Record<string, string>;
  onKeep: (id: string) => void;
  onDismiss: () => void;
}) {
  const { t } = useI18n();
  const { settings } = useApp();
  // Prefer a hand-edited entry, then one from Google (it stays up to date).
  const preferred = entries.find((a) => a.edited) ?? entries.find((a) => a.source === "google") ?? entries[0];
  const [keep, setKeep] = useState(preferred.id);
  return (
    <section class="merge-card">
      <header>
        <Icon name="copy" size={16} />
        <strong>{t("merge.duplicate", { name: entries[0].name })}</strong>
      </header>
      {!sameAddress && <p class="small muted">{t("merge.differentAddresses")}</p>}
      <div class="merge-options" role="radiogroup">
        {entries.map((a) => (
          <label key={a.id} class={a.id === keep ? "on" : ""}>
            <input type="radio" name={`keep-${entries[0].id}`} checked={a.id === keep} onChange={() => setKeep(a.id)} />
            <span class="grow">{formatAddress(a, settings.options.homeCountry).join(", ")}</span>
            {a.source && SOURCE_KEYS[a.source] && <span class="tag neutral">{t(SOURCE_KEYS[a.source])}</span>}
            {sent[a.id] && (
              <span class="tag ok">
                <Icon name="send" size={11} />
              </span>
            )}
          </label>
        ))}
      </div>
      <div class="row end">
        <Button variant="ghost" size="sm" onClick={onDismiss}>
          {t("merge.notSame")}
        </Button>
        <Button variant="primary" size="sm" icon="check" onClick={() => onKeep(keep)}>
          {t("merge.keepChosen")}
        </Button>
      </div>
    </section>
  );
}
