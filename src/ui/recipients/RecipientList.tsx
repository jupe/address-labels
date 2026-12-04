import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { addressIssues, chooseAlternative, destinationOf, emptyAddress, formatAddress, newId, type Address } from "../../core/address";
import { flagEmoji } from "../../core/countries";
import { exportCsv } from "../../core/csv";
import { setSent } from "../../core/lists";
import { SORT_KEYS, type SortKey } from "../../core/sort";
import { useI18n, type Key } from "../../i18n";
import { demoAddresses } from "../demo";
import { downloadText, timestamp } from "../files";
import { Icon } from "../icons";
import { Button } from "../kit";
import { useApp } from "../state";
import { AddressDialog } from "./AddressDialog";
import { csvHeaders } from "./headers";
import { ListSwitcher } from "./ListSwitcher";
import { MergeDialog, useSuggestions } from "./MergeDialog";
import { separateHousehold } from "../../core/households";

const FIELDS = ["name", "street", "extended", "poBox", "postalCode", "city", "region", "country", "countryCode"] as const;

export function RecipientList({ withoutAddress }: { withoutAddress: string[] }) {
  const { t, locale } = useI18n();
  const { list, setList, settings, updateSettings, sorted } = useApp();
  const [onlyUnsent, setOnlyUnsent] = useState(false);
  const sentDate = useMemo(() => new Intl.DateTimeFormat(locale, { day: "numeric", month: "numeric", year: "2-digit" }), [locale]);
  const home = settings.options.homeCountry;
  const [query, setQuery] = useState("");
  const [onlyIssues, setOnlyIssues] = useState(false);
  const [editing, setEditing] = useState<{ address: Address; isNew: boolean } | null>(null);
  const [menu, setMenu] = useState(false);
  const [merging, setMerging] = useState(false);
  const suggestions = useSuggestions();
  const nHouseholds = suggestions.filter((s) => s.kind === "household").length;
  const nDuplicates = suggestions.length - nHouseholds;
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !menuRef.current?.contains(e.target as Node)) setMenu(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [menu]);
  const excluded = useMemo(() => new Set(list.excluded), [list.excluded]);

  const rows = useMemo(
    () =>
      sorted.map((a) => {
        const lines = formatAddress(a, home);
        return { a, lines, issues: addressIssues(a, home), dest: destinationOf(a, home), text: lines.join(" ").toLowerCase() };
      }),
    [sorted, home],
  );
  const withIssues = rows.filter((r) => r.issues.length).length;
  const sentCount = rows.filter((r) => list.sent[r.a.id]).length;
  const q = query.trim().toLowerCase();
  const visible = rows.filter((r) => (!q || r.text.includes(q)) && (!onlyIssues || r.issues.length) && (!onlyUnsent || !list.sent[r.a.id]));
  const selected = list.addresses.length - list.addresses.filter((a) => excluded.has(a.id)).length;

  const update = (addresses: Address[], ex = list.excluded) =>
    setList({ addresses, excluded: ex.filter((id) => addresses.some((a) => a.id === id)) });
  const toggle = (id: string) =>
    setList({ ...list, excluded: excluded.has(id) ? list.excluded.filter((x) => x !== id) : [...list.excluded, id] });
  const setAll = (on: boolean) => setList({ ...list, excluded: on ? [] : list.addresses.map((a) => a.id) });
  const toggleSent = (id: string) => setList(setSent(list, [id], !list.sent[id]));
  const selectedIds = () => list.addresses.filter((a) => !excluded.has(a.id)).map((a) => a.id);

  function save(a: Address) {
    if (editing?.isNew) {
      update([{ ...a, source: "manual" }, ...list.addresses]);
    } else {
      const stored = list.addresses.find((x) => x.id === a.id);
      // Choosing another of the contact's addresses is not a hand edit: compare against that address.
      const before = stored && a.altIndex !== stored.altIndex && a.altIndex !== undefined ? chooseAlternative(stored, a.altIndex) : stored;
      const original =
        before?.original ?? (before && before.source !== "manual" ? (({ original: _o, ...rest }) => rest)(before) : undefined);
      const restored = !!original && !a.lines?.length && FIELDS.every((f) => (a[f] ?? "") === (original[f] ?? ""));
      update(
        list.addresses.map((x) =>
          x.id === a.id ? { ...a, edited: a.source !== "manual" && !restored, original: restored ? undefined : original } : x,
        ),
      );
    }
    setEditing(null);
  }

  function remove(id: string) {
    update(list.addresses.filter((a) => a.id !== id));
    setEditing(null);
  }

  return (
    <div class="recipients">
      <ListSwitcher />
      {withoutAddress.length > 0 && (
        <details class="callout warn">
          <summary>
            <Icon name="alert" size={16} /> {t("google.missing", { n: withoutAddress.length })}
          </summary>
          <p>{withoutAddress.join(", ")}</p>
        </details>
      )}
      {suggestions.length > 0 && (
        <div class="callout info suggest">
          <Icon name="users" size={16} />
          <span class="grow">
            {[
              ...(nHouseholds ? [t("merge.bannerHouseholds", { n: nHouseholds })] : []),
              ...(nDuplicates ? [t("merge.bannerDuplicates", { n: nDuplicates })] : []),
            ].join(" · ")}
          </span>
          <Button size="sm" onClick={() => setMerging(true)}>
            {t("merge.review")}
          </Button>
        </div>
      )}
      {merging && <MergeDialog onClose={() => setMerging(false)} />}

      <div class="list-toolbar">
        <div class="search-box grow">
          <Icon name="search" size={16} />
          <input
            type="search"
            placeholder={t("list.search")}
            value={query}
            onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
          />
        </div>
        <Button icon="plus" onClick={() => setEditing({ address: emptyAddress({ id: newId("manual"), source: "manual" }), isNew: true })}>
          {t("list.add")}
        </Button>
        <div class="menu-wrap" ref={menuRef}>
          <Button icon="more" aria-label={t("list.more")} title={t("list.more")} aria-expanded={menu} onClick={() => setMenu(!menu)} />
          {menu && (
            <div class="menu" role="menu" onClick={() => setMenu(false)}>
              <button
                role="menuitem"
                disabled={!selected}
                onClick={() =>
                  downloadText(
                    exportCsv(
                      list.addresses.filter((a) => !excluded.has(a.id)),
                      csvHeaders(t),
                    ),
                    `${t("recipients.title").toLowerCase()}-${timestamp()}.csv`,
                    "text/csv;charset=utf-8",
                  )
                }
              >
                <Icon name="download" size={16} /> {t("list.export")}
              </button>
              <button role="menuitem" disabled={!selected} onClick={() => setList(setSent(list, selectedIds(), true))}>
                <Icon name="send" size={16} /> {t("sent.markSelected", { n: selected })}
              </button>
              <button
                role="menuitem"
                disabled={!sentCount}
                onClick={() => setList({ ...list, excluded: list.addresses.filter((x) => list.sent[x.id]).map((x) => x.id) })}
              >
                <Icon name="check" size={16} /> {t("sent.selectUnsent")}
              </button>
              <button
                role="menuitem"
                disabled={!sentCount}
                onClick={() => confirm(t("sent.clearConfirm")) && setList({ ...list, sent: {} })}
              >
                <Icon name="refresh" size={16} /> {t("sent.clear")}
              </button>
              <hr />
              <button
                role="menuitem"
                onClick={() => (!list.addresses.length || confirm(t("list.demoConfirm"))) && update(demoAddresses(), [])}
              >
                <Icon name="sparkle" size={16} /> {t("list.demo")}
              </button>
              <button
                role="menuitem"
                class="danger"
                disabled={!list.addresses.length}
                onClick={() => confirm(t("list.clearConfirm")) && update([], [])}
              >
                <Icon name="trash" size={16} /> {t("list.clear")}
              </button>
            </div>
          )}
        </div>
      </div>

      {list.addresses.length > 0 && (
        <div class="list-head">
          <label class="check">
            <input
              type="checkbox"
              checked={selected === list.addresses.length}
              ref={(el) => {
                if (el) el.indeterminate = selected > 0 && selected < list.addresses.length;
              }}
              onChange={(e) => setAll((e.target as HTMLInputElement).checked)}
              aria-label={t("list.selectAll")}
            />
            <span>{t("list.selected", { selected, total: list.addresses.length })}</span>
          </label>
          {withIssues > 0 && (
            <button type="button" class={`issue-filter ${onlyIssues ? "on" : ""}`} onClick={() => setOnlyIssues(!onlyIssues)}>
              <Icon name="alert" size={14} />
              {t("list.incomplete", { n: withIssues })}
              <span class="muted">· {onlyIssues ? t("list.showAll") : t("list.showIncomplete")}</span>
            </button>
          )}
          {sentCount > 0 && (
            <button type="button" class={`issue-filter sent-filter ${onlyUnsent ? "on" : ""}`} onClick={() => setOnlyUnsent(!onlyUnsent)}>
              <Icon name="send" size={14} />
              {t("sent.unsent", { n: rows.length - sentCount })}
              <span class="muted">· {onlyUnsent ? t("list.showAll") : t("sent.showUnsent")}</span>
            </button>
          )}
          <label class="sort-select">
            <Icon name="sort" size={15} />
            <select
              value={settings.sort}
              aria-label={t("sort.label")}
              title={t("sort.hint")}
              onChange={(e) => updateSettings({ sort: (e.target as HTMLSelectElement).value as SortKey })}
            >
              {SORT_KEYS.map((k) => (
                <option key={k} value={k}>
                  {t(`sort.${k}` as Key)}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {list.addresses.length > 0 ? (
        <ul class="address-list">
          {visible.map(({ a, lines, issues, dest }) => {
            const on = !excluded.has(a.id);
            return (
              <li key={a.id} class={`${on ? "" : "off"} ${list.sent[a.id] ? "sent" : ""}`}>
                <input type="checkbox" checked={on} onChange={() => toggle(a.id)} aria-label={lines[0] ?? ""} />
                <button type="button" class="address" onClick={() => setEditing({ address: a, isNew: false })} title={t("list.edit")}>
                  <span class="addr-lines">
                    {lines.map((l, i) => (
                      <span key={i} class={i === 0 ? "name" : ""}>
                        {l}
                      </span>
                    ))}
                  </span>
                  <span class="addr-meta">
                    {dest && dest !== home && (
                      <span class="flag" title={dest}>
                        {flagEmoji(dest)}
                      </span>
                    )}
                    {!!a.members?.length && (
                      <span class="tag neutral" title={a.members.map((m) => m.name).join(", ")}>
                        <Icon name="users" size={12} /> {a.members.length}
                      </span>
                    )}
                    {(a.alternatives?.length ?? 0) > 1 && (
                      <span class="tag neutral" title={t("alt.tagTitle", { n: a.alternatives!.length })}>
                        <Icon name="home" size={12} /> {a.alternatives![a.altIndex ?? 0]?.label}
                      </span>
                    )}
                    {a.edited && <span class="tag">{t("list.edited")}</span>}
                    {issues.length > 0 && (
                      <span class="tag warn" title={issues.map((i) => t(`issue.${i}` as Key)).join(", ")}>
                        <Icon name="alert" size={12} /> {t(`issue.${issues[0]}` as Key)}
                      </span>
                    )}
                    <Icon name="pencil" size={15} class="edit-icon" />
                  </span>
                </button>
                <button
                  type="button"
                  class={`sent-toggle ${list.sent[a.id] ? "on" : ""}`}
                  onClick={() => toggleSent(a.id)}
                  aria-pressed={!!list.sent[a.id]}
                  title={list.sent[a.id] ? t("sent.unmark") : t("sent.mark")}
                >
                  <Icon name={list.sent[a.id] ? "check" : "send"} size={14} />
                  {list.sent[a.id] && <span>{sentDate.format(new Date(list.sent[a.id]))}</span>}
                </button>
              </li>
            );
          })}
          {!visible.length && <li class="muted empty-row">{t("list.noMatches")}</li>}
        </ul>
      ) : (
        <div class="empty-state">
          <Icon name="mail" size={32} />
          <p>{t("list.empty")}</p>
          <Button variant="ghost" icon="sparkle" onClick={() => update(demoAddresses(), [])}>
            {t("list.demo")}
          </Button>
        </div>
      )}

      {editing && (
        <AddressDialog
          address={editing.address}
          isNew={editing.isNew}
          original={
            editing.address.edited && editing.address.source === "google" ? (editing.address.original as Address | undefined) : null
          }
          homeCountry={home}
          onSave={save}
          onDelete={() => remove(editing.address.id)}
          onSeparate={() => {
            setList(separateHousehold(list, editing.address.id));
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
