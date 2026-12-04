import { useEffect, useMemo, useState } from "preact/hooks";
import type { Layout } from "../core/layout";
import { perPage } from "../core/layout";
import { measure, pdfBlob, renderCalibrationPdf, renderPdf } from "../core/pdf";
import { DEFAULT_LAYOUT_ID } from "../core/presets";
import { normalizeOptions, planPages, type RenderOptions } from "../core/plan";
import * as store from "../core/storage";
import type { FetchResult } from "../google/contacts";
import { AddressList } from "./AddressPanel";
import { Section } from "./fields";
import { downloadBlob, printPdfBlob, timestamp } from "./files";
import { GooglePanel } from "./GooglePanel";
import { OptionsPanel } from "./OptionsPanel";
import { Preview } from "./Preview";
import { SheetEditor, SheetPicker } from "./SheetPanel";

type Notice = { kind: "ok" | "error" | "info"; text: string; id: number };

export function App() {
  const [settings, setSettings] = useState(store.loadSettings);
  const [custom, setCustom] = useState(store.loadCustomLayouts);
  const [list, setList] = useState(store.loadList);
  const [withoutAddress, setWithoutAddress] = useState<string[]>([]);
  const [editor, setEditor] = useState<{ draft: Layout; isNew: boolean } | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [outline, setOutline] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [printing, setPrinting] = useState(false);

  useEffect(() => store.saveSettings(settings), [settings]);
  useEffect(() => store.saveCustomLayouts(custom), [custom]);
  useEffect(() => store.saveList(list), [list]);

  const notify = (kind: Notice["kind"], text: string) => setNotice({ kind, text, id: Date.now() });
  useEffect(() => {
    if (!notice || notice.kind === "error") return;
    const t = setTimeout(() => setNotice((n) => (n?.id === notice.id ? null : n)), 6000);
    return () => clearTimeout(t);
  }, [notice]);

  const layouts = useMemo(() => store.allLayouts(custom), [custom]);
  const savedLayout = layouts.find((l) => l.id === settings.layoutId) ?? layouts[0];
  const layout = editor?.draft && editor.draft.cols > 0 && editor.draft.rows > 0 && editor.draft.labelWidth > 0 && editor.draft.labelHeight > 0 ? editor.draft : savedLayout;
  const options = useMemo(() => normalizeOptions({ ...settings.options, outline }), [settings.options, outline]);

  const excluded = useMemo(() => new Set(list.excluded), [list.excluded]);
  const selected = useMemo(() => list.addresses.filter((a) => !excluded.has(a.id)), [list.addresses, excluded]);
  const pages = useMemo(() => {
    try {
      return planPages(selected, layout, options, measure());
    } catch {
      return planPages([], savedLayout, options, measure());
    }
  }, [selected, layout, savedLayout, options]);
  const truncated = pages.flatMap((p) => p.labels).filter((l) => l.text?.truncated).length;
  const labelCount = selected.length * options.copies;

  const setOptions = (o: RenderOptions) => setSettings({ ...settings, options: o });

  function toggleUsed(index: number) {
    const o = settings.options;
    let used = new Set(o.usedSlots);
    let skip = o.skip;
    if (index < skip) {
      // Clicking inside the skipped range: turn the range into individual marks.
      for (let i = 0; i < skip; i++) used.add(i);
      skip = 0;
    }
    if (used.has(index)) used.delete(index);
    else used.add(index);
    used = new Set([...used].filter((i) => i < perPage(layout)));
    setOptions({ ...o, skip, usedSlots: [...used].sort((a, b) => a - b) });
  }

  function onFetched(r: FetchResult, labelNames: string[]) {
    const manual = list.addresses.filter((a) => a.source === "manual");
    const edited = list.addresses.filter((a) => a.source === "google" && a.lines);
    if (list.addresses.length && list.addresses.some((a) => a.source !== "google" || a.lines)) {
      const keep = confirm(
        `Haettiin ${r.addresses.length} osoitetta. Korvataanko nykyinen lista?\n\nOK = korvaa (käsin lisätyt ${manual.length} ja muokatut ${edited.length} säilytetään), Peruuta = lisää uudet perään.`,
      );
      if (!keep) {
        const known = new Set(list.addresses.map((a) => a.id));
        setList({ ...list, addresses: [...list.addresses, ...r.addresses.filter((a) => !known.has(a.id))] });
        setWithoutAddress(r.withoutAddress);
        return notify("ok", `Lisättiin ${r.addresses.filter((a) => !known.has(a.id)).length} uutta osoitetta.`);
      }
    }
    const editedById = new Map(edited.map((a) => [a.id, a]));
    const merged = [...manual, ...r.addresses.map((a) => (editedById.get(a.id) ? { ...a, lines: editedById.get(a.id)!.lines } : a))];
    setList({ addresses: merged, excluded: list.excluded.filter((id) => merged.some((a) => a.id === id)) });
    setWithoutAddress(r.withoutAddress);
    notify("ok", `Haettiin ${r.addresses.length} osoitetta tunnisteilta ${labelNames.join(", ")}.`);
  }

  function makePdf() {
    return renderPdf(selected, savedLayout, options, `Osoitetarrat ${timestamp()}`);
  }

  async function doPrint(kind: "labels" | "calibration") {
    setPrinting(true);
    try {
      const doc = kind === "labels" ? makePdf() : renderCalibrationPdf(savedLayout, options);
      const how = await printPdfBlob(pdfBlob(doc));
      notify("info", how === "tab" ? "PDF avattiin uuteen välilehteen – tulosta sieltä 100 % koossa." : "Valitse tulostusikkunassa koko 100 % / “Todellinen koko” (ei “Sovita sivulle”).");
    } catch (e) {
      notify("error", (e as Error).message);
    } finally {
      setPrinting(false);
    }
  }

  function download(kind: "labels" | "calibration") {
    const doc = kind === "labels" ? makePdf() : renderCalibrationPdf(savedLayout, options);
    downloadBlob(pdfBlob(doc), kind === "labels" ? `osoitetarrat-${timestamp()}.pdf` : `kalibrointi-${savedLayout.id}.pdf`);
  }

  return (
    <div class="app">
      <header class="topbar">
        <div class="brand">
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <rect x="3" y="7" width="26" height="18" rx="2" />
            <path d="M8 13h10M8 17h14M8 21h7" />
          </svg>
          <div>
            <h1>Osoitetarrat</h1>
            <p>Google-yhteystiedoista tarra-arkille</p>
          </div>
        </div>
        <span class="privacy" title="Osoitteet kulkevat vain selaimesi ja Googlen välillä. Asetukset tallentuvat tämän selaimen paikalliseen muistiin.">
          🔒 Kaikki tapahtuu selaimessasi
        </span>
      </header>

      {notice && (
        <div class={`notice ${notice.kind}`} role={notice.kind === "error" ? "alert" : "status"}>
          <span>{notice.text}</span>
          <button class="btn ghost small" onClick={() => setNotice(null)} aria-label="Sulje">
            ✕
          </button>
        </div>
      )}

      <main class="columns">
        <div class="col">
          <Section title="Hae Google-yhteystiedoista" step={1}>
            <GooglePanel
              clientId={settings.clientId}
              onClientId={(clientId) => setSettings({ ...settings, clientId })}
              labelIds={settings.labelIds}
              onLabelIds={(labelIds) => setSettings({ ...settings, labelIds })}
              onFetched={onFetched}
              notify={notify}
            />
          </Section>
          <Section title="Vastaanottajat" step={2}>
            <AddressList list={list} setList={setList} homeCountry={options.homeCountry} withoutAddress={withoutAddress} notify={notify} />
          </Section>
        </div>

        <div class="col">
          <Section
            title="Tarra-arkki"
            step={3}
            actions={
              <button class={`btn ghost small ${showOptions ? "active" : ""}`} onClick={() => setShowOptions(!showOptions)}>
                ⚙ Asetukset
              </button>
            }
          >
            {editor ? (
              <SheetEditor
                draft={editor.draft}
                isNew={editor.isNew}
                existingIds={custom.map((c) => c.id)}
                onChange={(draft) => setEditor({ ...editor, draft })}
                onCancel={() => setEditor(null)}
                onSave={(l) => {
                  setCustom([...custom.filter((c) => c.id !== l.id), l]);
                  setSettings({ ...settings, layoutId: l.id, options: { ...settings.options, usedSlots: [] } });
                  setEditor(null);
                  notify("ok", `Arkki “${l.name}” tallennettu.`);
                }}
              />
            ) : (
              <SheetPicker
                layouts={layouts}
                selectedId={savedLayout.id}
                onSelect={(layoutId) => setSettings({ ...settings, layoutId, options: { ...settings.options, usedSlots: [] } })}
                onEdit={(draft, isNew) => setEditor({ draft, isNew })}
                onDelete={(id) => {
                  setCustom(custom.filter((c) => c.id !== id));
                  if (settings.layoutId === id) setSettings({ ...settings, layoutId: DEFAULT_LAYOUT_ID });
                }}
                onImport={(ls) => setCustom([...custom.filter((c) => !ls.some((l) => l.id === c.id)), ...ls])}
                notify={notify}
              />
            )}
            {showOptions && <OptionsPanel options={settings.options} onChange={setOptions} />}
          </Section>

          <Section
            title="Esikatselu"
            step={4}
            actions={
              <span class="muted small">
                {labelCount} tarraa · {pages.length} arkki{pages.length > 1 ? "a" : ""}
              </span>
            }
          >
            <Preview layout={layout} pages={pages} options={options} onToggleUsed={toggleUsed} />
            <p class="hint center">
              Klikkaa tarraa merkitäksesi sen jo käytetyksi – osoitteet siirtyvät seuraaviin vapaisiin.
              {truncated > 0 && <strong class="warn"> {truncated} osoitetta ei mahdu kokonaan – lyhennä niitä tai valitse isompi tarra.</strong>}
            </p>
          </Section>
        </div>
      </main>

      <footer class="actionbar">
        <label class="inline-check" title="Piirtää tarrojen reunat – testitulostukseen tavalliselle paperille">
          <input type="checkbox" checked={outline} onChange={(e) => setOutline((e.target as HTMLInputElement).checked)} />
          Reunaviivat
        </label>
        <div class="calib">
          <span class="muted small">Kalibrointisivu:</span>
          <button class="btn ghost small" onClick={() => doPrint("calibration")} disabled={printing || !!editor}>
            Tulosta
          </button>
          <button class="btn ghost small" onClick={() => download("calibration")} disabled={!!editor}>
            PDF
          </button>
        </div>
        <span class="grow" />
        {editor && <span class="muted small">Tallenna tai peru arkin muokkaus ennen tulostusta.</span>}
        <button class="btn" disabled={!selected.length || !!editor} onClick={() => download("labels")}>
          ⬇ Lataa PDF
        </button>
        <button class="btn primary big" disabled={!selected.length || printing || !!editor} onClick={() => doPrint("labels")}>
          🖨 Tulosta {selected.length ? `${labelCount} tarraa` : ""}
        </button>
      </footer>
    </div>
  );
}
