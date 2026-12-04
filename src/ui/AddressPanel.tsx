import { useMemo, useState } from "preact/hooks";
import { emptyAddress, formatAddress, newId, type Address } from "../core/address";
import { exportCsv, importCsv } from "../core/csv";
import type { SavedList } from "../core/storage";
import { demoAddresses } from "./demo";
import { downloadText, pickFile, timestamp } from "./files";

interface Props {
  list: SavedList;
  setList: (l: SavedList) => void;
  homeCountry: string;
  withoutAddress: string[];
  notify: (kind: "ok" | "error" | "info", text: string) => void;
}

export function AddressList({ list, setList, homeCountry, withoutAddress, notify }: Props) {
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const excluded = new Set(list.excluded);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return list.addresses;
    return list.addresses.filter((a) => formatAddress(a, homeCountry).join(" ").toLowerCase().includes(q));
  }, [list.addresses, query, homeCountry]);

  const selected = list.addresses.length - list.addresses.filter((a) => excluded.has(a.id)).length;

  const update = (addresses: Address[], ex = list.excluded) => setList({ addresses, excluded: ex.filter((id) => addresses.some((a) => a.id === id)) });
  const toggle = (id: string) => setList({ ...list, excluded: excluded.has(id) ? list.excluded.filter((x) => x !== id) : [...list.excluded, id] });
  const setAll = (on: boolean) => setList({ ...list, excluded: on ? [] : list.addresses.map((a) => a.id) });

  function startEdit(a: Address) {
    setEditing(a.id);
    setDraft(formatAddress(a, homeCountry).join("\n"));
  }

  function saveEdit(a: Address) {
    const lines = draft.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (!lines.length) return removeOne(a.id);
    const auto = a.source === "manual" ? null : formatAddress({ ...a, lines: undefined }, homeCountry).join("\n");
    const changed = { ...a, lines: auto === lines.join("\n") ? undefined : lines, name: a.name || lines[0] };
    update(list.addresses.map((x) => (x.id === a.id ? changed : x)));
    setEditing(null);
  }

  function removeOne(id: string) {
    update(list.addresses.filter((a) => a.id !== id));
    setEditing(null);
  }

  function addManual() {
    const a = emptyAddress({ id: newId("manual"), source: "manual", lines: [] });
    setList({ ...list, addresses: [a, ...list.addresses] });
    setEditing(a.id);
    setDraft("");
    setQuery("");
  }

  async function importFile() {
    const file = await pickFile(".csv,text/csv");
    if (!file) return;
    const r = importCsv(await file.text());
    if (r.unknownFormat) return notify("error", "CSV:n sarakkeita ei tunnistettu. Käytä otsikoita nimi; katuosoite; postinumero; postitoimipaikka; maa – tai Google-yhteystietojen CSV-vientiä.");
    if (!r.addresses.length) return notify("error", "CSV-tiedostosta ei löytynyt osoitteita.");
    const replace = !list.addresses.length || confirm(`Korvataanko nykyinen lista (${list.addresses.length} osoitetta)?\n\nOK = korvaa, Peruuta = lisää listan perään.`);
    update(replace ? r.addresses : [...list.addresses, ...r.addresses], replace ? [] : list.excluded);
    notify("ok", `Tuotiin ${r.addresses.length} osoitetta${r.skipped ? `, ${r.skipped} tyhjää riviä ohitettiin` : ""}.`);
  }

  function exportFile() {
    const rows = list.addresses.filter((a) => !excluded.has(a.id));
    downloadText(exportCsv(rows), `osoitteet-${timestamp()}.csv`, "text/csv;charset=utf-8");
  }

  function loadDemo() {
    if (list.addresses.length && !confirm("Korvataanko nykyinen lista esimerkkiosoitteilla?")) return;
    update(demoAddresses(), []);
  }

  function clearAll() {
    if (confirm("Tyhjennetäänkö osoitelista? (Google-yhteystietoihin tämä ei vaikuta.)")) update([], []);
  }

  return (
    <div class="addresses">
      <div class="toolbar">
        <button class="btn" onClick={addManual}>
          + Lisää käsin
        </button>
        <button class="btn" onClick={importFile} title="Tuo CSV (myös Google-yhteystietojen CSV-vienti)">
          Tuo CSV
        </button>
        <button class="btn" onClick={exportFile} disabled={!selected}>
          Vie CSV
        </button>
        <span class="grow" />
        {!list.addresses.length ? (
          <button class="btn ghost" onClick={loadDemo}>
            Kokeile esimerkeillä
          </button>
        ) : (
          <button class="btn ghost danger" onClick={clearAll}>
            Tyhjennä
          </button>
        )}
      </div>

      {withoutAddress.length > 0 && (
        <details class="warning">
          <summary>
            ⚠ {withoutAddress.length} henkilöltä puuttuu postiosoite – heitä ei tulosteta
          </summary>
          <p>{withoutAddress.join(", ")}</p>
        </details>
      )}

      {list.addresses.length > 0 && (
        <div class="row between list-head">
          <label class="check-all">
            <input
              type="checkbox"
              checked={selected === list.addresses.length}
              ref={(el) => {
                if (el) el.indeterminate = selected > 0 && selected < list.addresses.length;
              }}
              onChange={(e) => setAll((e.target as HTMLInputElement).checked)}
            />
            <span>
              <strong>{selected}</strong> / {list.addresses.length} valittu
            </span>
          </label>
          {list.addresses.length > 6 && (
            <input class="search small" type="search" placeholder="Suodata…" value={query} onInput={(e) => setQuery((e.target as HTMLInputElement).value)} />
          )}
        </div>
      )}

      <ul class="address-list">
        {visible.map((a) => {
          const lines = formatAddress(a, homeCountry);
          const on = !excluded.has(a.id);
          return (
            <li key={a.id} class={`${on ? "" : "off"} ${editing === a.id ? "editing" : ""}`}>
              {editing === a.id ? (
                <div class="editor">
                  <textarea
                    rows={Math.max(4, lines.length + 1)}
                    value={draft}
                    placeholder={"Nimi\nKatuosoite\nPostinumero TOIMIPAIKKA\n(MAA)"}
                    ref={(el) => {
                      if (el && !el.dataset.focused) {
                        el.dataset.focused = "1";
                        el.focus();
                      }
                    }}
                    onInput={(e) => setDraft((e.target as HTMLTextAreaElement).value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) saveEdit(a);
                      if (e.key === "Escape") (a.source === "manual" && !lines.length ? removeOne(a.id) : setEditing(null));
                    }}
                  />
                  <div class="row">
                    <button class="btn primary small" onClick={() => saveEdit(a)}>
                      Valmis
                    </button>
                    <button class="btn ghost small" onClick={() => (a.source === "manual" && !lines.length ? removeOne(a.id) : setEditing(null))}>
                      Peruuta
                    </button>
                    <span class="grow" />
                    {a.lines && a.source !== "manual" && (
                      <button
                        class="btn ghost small"
                        onClick={() => {
                          update(list.addresses.map((x) => (x.id === a.id ? { ...x, lines: undefined } : x)));
                          setEditing(null);
                        }}
                      >
                        Palauta alkuperäinen
                      </button>
                    )}
                    <button class="btn ghost small danger" onClick={() => removeOne(a.id)}>
                      Poista
                    </button>
                  </div>
                  <p class="hint">Muutos koskee vain tätä tulostusta – Google-yhteystieto ei muutu. Ctrl/⌘+Enter tallentaa.</p>
                </div>
              ) : (
                <>
                  <input type="checkbox" checked={on} onChange={() => toggle(a.id)} aria-label={`Tulosta ${lines[0] ?? ""}`} />
                  <button class="address" onClick={() => startEdit(a)} title="Muokkaa">
                    {lines.map((l, i) => (
                      <span key={i} class={i === 0 ? "name" : ""}>
                        {l}
                      </span>
                    ))}
                    {a.lines && a.source !== "manual" && <span class="tag">muokattu</span>}
                  </button>
                </>
              )}
            </li>
          );
        })}
      </ul>

      {!list.addresses.length && (
        <p class="empty">
          Lista on tyhjä. Hae osoitteet Googlesta, tuo CSV, lisää osoite käsin – tai kokeile esimerkkiosoitteilla.
        </p>
      )}
    </div>
  );
}
