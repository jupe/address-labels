import { useMemo, useState } from "preact/hooks";
import { marginLeft, marginTop, matchesQuery, perPage, slugify, validateLayout, DEFAULT_PADDING, type Layout } from "../core/layout";
import { PRESETS } from "../core/presets";
import { exportLayouts, importLayouts } from "../core/storage";
import { fmtNum, NumField } from "./fields";
import { downloadText, pickFile } from "./files";

interface PickerProps {
  layouts: Layout[];
  selectedId: string;
  onSelect: (id: string) => void;
  onEdit: (draft: Layout, isNew: boolean) => void;
  onDelete: (id: string) => void;
  onImport: (layouts: Layout[]) => void;
  notify: (kind: "ok" | "error" | "info", text: string) => void;
}

const sizeText = (l: Layout) => `${fmtNum(l.labelWidth, 3)} × ${fmtNum(l.labelHeight, 3)} mm`;

export function SheetPicker({ layouts, selectedId, onSelect, onEdit, onDelete, onImport, notify }: PickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [maker, setMaker] = useState("");
  const [perSheet, setPerSheet] = useState("");
  const selected = layouts.find((l) => l.id === selectedId) ?? layouts[0];
  const custom = layouts.filter((l) => !l.builtin);

  const makers = useMemo(() => [...new Set(layouts.map((l) => (l.builtin ? l.manufacturer ?? "" : "Omat")))].filter(Boolean), [layouts]);
  const counts = useMemo(() => [...new Set(layouts.map(perPage))].sort((a, b) => a - b), [layouts]);

  const filtered = layouts.filter(
    (l) =>
      matchesQuery(l, query) &&
      (!maker || (l.builtin ? l.manufacturer === maker : maker === "Omat")) &&
      (!perSheet || perPage(l) === Number(perSheet)),
  );

  function newSheet(base?: Layout) {
    const name = base ? `${base.name} (oma)` : "Oma tarra-arkki";
    const draft: Layout = base
      ? { ...base, id: "", name, builtin: false, codes: [], manufacturer: "", marginLeft: base.marginLeft ?? null, marginTop: base.marginTop ?? null }
      : { id: "", name, page: "A4", cols: 3, rows: 8, labelWidth: 70, labelHeight: 36, hGap: 0, vGap: 0, padding: DEFAULT_PADDING, builtin: false };
    onEdit(draft, true);
    setOpen(false);
  }

  async function importFile() {
    const f = await pickFile(".json,application/json");
    if (!f) return;
    try {
      const r = importLayouts(await f.text());
      onImport(r.layouts);
      notify(r.layouts.length ? "ok" : "error", `Tuotiin ${r.layouts.length} arkkia${r.rejected ? `, ${r.rejected} hylättiin (virheellinen tai sama tunnus kuin valmiilla)` : ""}.`);
    } catch {
      notify("error", "Tiedosto ei ole kelvollinen JSON.");
    }
  }

  return (
    <div class="sheet-picker">
      <button class="sheet-current" onClick={() => setOpen(!open)} aria-expanded={open}>
        <SheetIcon layout={selected} />
        <span class="grow">
          <strong>{selected.name}</strong>
          <span class="muted">
            {perPage(selected)} tarraa · {selected.cols}×{selected.rows} · {sizeText(selected)} · {selected.page}
          </span>
        </span>
        <span class="chev">{open ? "▴" : "▾"}</span>
      </button>

      {open && (
        <div class="sheet-dropdown">
          <div class="row filters">
            <input
              class="search grow"
              type="search"
              placeholder="Hae koodilla tai koolla: L7160, 3474, 70x36…"
              value={query}
              ref={(el) => {
                if (el && !el.dataset.focused) {
                  el.dataset.focused = "1";
                  el.focus();
                }
              }}
              onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
            />
            <select value={maker} onChange={(e) => setMaker((e.target as HTMLSelectElement).value)} aria-label="Valmistaja">
              <option value="">Kaikki valmistajat</option>
              {makers.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
            <select value={perSheet} onChange={(e) => setPerSheet((e.target as HTMLSelectElement).value)} aria-label="Tarroja arkilla">
              <option value="">Tarroja/arkki</option>
              {counts.map((c) => (
                <option key={c} value={c}>
                  {c} kpl
                </option>
              ))}
            </select>
          </div>
          <ul class="sheet-list">
            {filtered.map((l) => (
              <li key={l.id} class={l.id === selected.id ? "active" : ""}>
                <button
                  class="sheet-item"
                  onClick={() => {
                    onSelect(l.id);
                    setOpen(false);
                  }}
                >
                  <SheetIcon layout={l} />
                  <span class="grow">
                    <strong>{l.name}</strong>
                    <span class="muted">
                      {perPage(l)} kpl · {l.cols}×{l.rows} · {sizeText(l)} · {l.page}
                      {l.codes && l.codes.length > 1 && <> · myös {l.codes.slice(1).join(", ")}</>}
                    </span>
                  </span>
                  {!l.builtin && <span class="tag">oma</span>}
                </button>
              </li>
            ))}
            {!filtered.length && <li class="muted pad">Ei osumia. Voit luoda oman arkin mitoilla.</li>}
          </ul>
          <div class="row toolbar">
            <button class="btn" onClick={() => newSheet()}>
              + Luo oma
            </button>
            <button class="btn" onClick={() => newSheet(selected)} title="Kopioi valittu arkki pohjaksi">
              Kopioi valittu ja muokkaa
            </button>
            <span class="grow" />
            <button class="btn ghost small" onClick={importFile}>
              Tuo
            </button>
            <button class="btn ghost small" disabled={!custom.length} onClick={() => downloadText(exportLayouts(custom), "tarra-arkit.json", "application/json")}>
              Vie omat
            </button>
          </div>
        </div>
      )}

      {!selected.builtin && !open && (
        <div class="row">
          <button class="btn small" onClick={() => onEdit({ ...selected }, false)}>
            Muokkaa arkkia
          </button>
          <button
            class="btn ghost small danger"
            onClick={() => confirm(`Poistetaanko arkki “${selected.name}”?`) && onDelete(selected.id)}
          >
            Poista
          </button>
        </div>
      )}
    </div>
  );
}

function SheetIcon({ layout: l }: { layout: Layout }) {
  const [pw, ph] = l.page === "Letter" ? [215.9, 279.4] : [210, 297];
  const left = marginLeft(l);
  const top = marginTop(l);
  const cells = [];
  for (let r = 0; r < l.rows; r++)
    for (let c = 0; c < l.cols; c++)
      cells.push(
        <rect
          key={`${r}-${c}`}
          x={left + c * (l.labelWidth + (l.hGap ?? 0))}
          y={top + r * (l.labelHeight + (l.vGap ?? 0))}
          width={l.labelWidth}
          height={l.labelHeight}
          rx={l.cornerRadius ?? 0}
        />,
      );
  return (
    <svg class="sheet-icon" viewBox={`0 0 ${pw} ${ph}`} aria-hidden="true">
      <rect class="paper" width={pw} height={ph} />
      {cells}
    </svg>
  );
}

interface EditorProps {
  draft: Layout;
  isNew: boolean;
  existingIds: string[];
  onChange: (l: Layout) => void;
  onSave: (l: Layout) => void;
  onCancel: () => void;
}

export function SheetEditor({ draft, isNew, existingIds, onChange, onSave, onCancel }: EditorProps) {
  const errors = validateLayout(draft);
  const set = (patch: Partial<Layout>) => onChange({ ...draft, ...patch });
  const autoLeft = draft.marginLeft == null;
  const autoTop = draft.marginTop == null;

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
        <label class="field grow">
          <span class="field-label">Nimi</span>
          <input type="text" value={draft.name} onInput={(e) => set({ name: (e.target as HTMLInputElement).value })} />
        </label>
        <label class="field">
          <span class="field-label">Paperi</span>
          <select value={draft.page} onChange={(e) => set({ page: (e.target as HTMLSelectElement).value as Layout["page"] })}>
            <option value="A4">A4</option>
            <option value="Letter">US Letter</option>
          </select>
        </label>
      </div>

      <fieldset>
        <legend>Ruudukko</legend>
        <NumField label="Sarakkeet" integer value={draft.cols} onChange={(v) => set({ cols: v ?? 0 })} width="5em" />
        <NumField label="Rivit" integer value={draft.rows} onChange={(v) => set({ rows: v ?? 0 })} width="5em" />
        <NumField label="Tarran leveys" value={draft.labelWidth} suffix="mm" onChange={(v) => set({ labelWidth: v ?? 0 })} />
        <NumField label="Tarran korkeus" value={draft.labelHeight} suffix="mm" onChange={(v) => set({ labelHeight: v ?? 0 })} />
      </fieldset>

      <fieldset>
        <legend>Välit ja marginaalit</legend>
        <NumField label="Vaakaväli" value={draft.hGap ?? 0} suffix="mm" onChange={(v) => set({ hGap: v ?? 0 })} hint="Tarrojen väli sivusuunnassa" />
        <NumField label="Pystyväli" value={draft.vGap ?? 0} suffix="mm" onChange={(v) => set({ vGap: v ?? 0 })} hint="Tarrojen väli pystysuunnassa" />
        <div class="field">
          <NumField
            label="Vasen marginaali"
            value={autoLeft ? marginLeft(draft) : draft.marginLeft}
            suffix="mm"
            disabled={autoLeft}
            onChange={(v) => set({ marginLeft: v })}
          />
          <label class="inline-check">
            <input type="checkbox" checked={autoLeft} onChange={(e) => set({ marginLeft: (e.target as HTMLInputElement).checked ? null : Math.round(marginLeft(draft) * 100) / 100 })} />
            keskitä
          </label>
        </div>
        <div class="field">
          <NumField label="Ylämarginaali" value={autoTop ? marginTop(draft) : draft.marginTop} suffix="mm" disabled={autoTop} onChange={(v) => set({ marginTop: v })} />
          <label class="inline-check">
            <input type="checkbox" checked={autoTop} onChange={(e) => set({ marginTop: (e.target as HTMLInputElement).checked ? null : Math.round(marginTop(draft) * 100) / 100 })} />
            keskitä
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>Tekstialue</legend>
        <NumField label="Sisämarginaali" value={draft.padding ?? DEFAULT_PADDING} suffix="mm" onChange={(v) => set({ padding: v ?? 0 })} hint="Etäisyys tarran reunasta tekstiin" />
        <NumField label="Kulmapyöristys" value={draft.cornerRadius ?? 0} suffix="mm" onChange={(v) => set({ cornerRadius: v ?? 0 })} hint="Vain esikatseluun ja reunaviivoihin" />
      </fieldset>

      <p class="hint">
        Mitat löytyvät yleensä pakkauksesta tai valmistajan sivuilta. Jos marginaaleja ei ole ilmoitettu, jätä “keskitä” päälle. Esikatselu päivittyy
        muokatessa.
      </p>
      {errors.length > 0 && (
        <ul class="errors">
          {errors.map((e) => (
            <li key={e.code}>{e.code}</li>
          ))}
        </ul>
      )}
      <div class="row">
        <button class="btn primary" disabled={errors.length > 0} onClick={save}>
          {isNew ? "Tallenna uusi arkki" : "Tallenna muutokset"}
        </button>
        <button class="btn ghost" onClick={onCancel}>
          Peruuta
        </button>
      </div>
    </div>
  );
}
