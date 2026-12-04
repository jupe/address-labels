import { useEffect, useMemo, useState } from "preact/hooks";
import type { Address } from "../core/address";
import { guessHomeCountry } from "../core/countries";
import { perPage, type Layout } from "../core/layout";
import { measure, pdfBlob, renderCalibrationPdf, renderPdf } from "../core/pdf";
import { normalizeOptions, planPages } from "../core/plan";
import { DEFAULT_LAYOUT_ID } from "../core/presets";
import { currencyFor } from "../core/stamps";
import type { Rows } from "../core/spreadsheet";
import * as store from "../core/storage";
import type { Settings } from "../core/storage";
import type { FetchResult } from "../google/contacts";
import { detectLang, I18nContext, isLang, LANGUAGES, makeI18n, type Lang } from "../i18n";
import { downloadBlob, printPdfBlob, timestamp } from "./files";
import { Icon } from "./icons";
import { Button, Card, Disclosure, Tabs, Toggle } from "./kit";
import { Preview } from "./Preview";
import { Footer, PrivacyBanner, PrivacyPill } from "./Privacy";
import { GoogleSource } from "./recipients/GoogleSource";
import { ImportDialog } from "./recipients/ImportDialog";
import { FileSource, PasteSource } from "./recipients/ImportSources";
import { RecipientList } from "./recipients/RecipientList";
import { PrintOptions } from "./sheet/PrintOptions";
import { SheetEditor } from "./sheet/SheetEditor";
import { SheetPicker } from "./sheet/SheetPicker";
import { AppContext, errorText, type AppState, type Notice, type NoticeKind } from "./state";
import { StampsCard } from "./Stamps";

const browserLangs = typeof navigator !== "undefined" ? navigator.languages ?? [navigator.language] : ["en"];

function initialSettings(): Settings {
  const home = guessHomeCountry(browserLangs);
  return store.loadSettings({
    homeCountry: home,
    currency: currencyFor(home),
    layoutId: home === "US" || home === "CA" ? "avery-5160" : DEFAULT_LAYOUT_ID,
  });
}

type SourceTab = "google" | "file" | "paste";

export function App() {
  const [settings, setSettings] = useState(initialSettings);
  const [custom, setCustom] = useState(store.loadCustomLayouts);
  const [list, setList] = useState(store.loadList);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [withoutAddress, setWithoutAddress] = useState<string[]>([]);
  const [tab, setTab] = useState<SourceTab>("google");
  const [importing, setImporting] = useState<{ rows: Rows; source: string } | null>(null);
  const [editor, setEditor] = useState<{ draft: Layout; isNew: boolean } | null>(null);
  const [outline, setOutline] = useState(false);
  const [printing, setPrinting] = useState(false);

  useEffect(() => store.saveSettings(settings), [settings]);
  useEffect(() => store.saveCustomLayouts(custom), [custom]);
  useEffect(() => store.saveList(list), [list]);

  // ---- language -----------------------------------------------------------
  const lang: Lang = isLang(settings.lang) ? settings.lang : detectLang(browserLangs);
  const i18n = useMemo(() => makeI18n(lang, (l) => setSettings((s) => ({ ...s, lang: l }))), [lang]);
  const { t } = i18n;
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t("app.title");
  }, [lang, t]);

  // ---- notices --------------------------------------------------------------
  const notify = (kind: NoticeKind, text: string) => setNotice({ kind, text, id: Date.now() });
  useEffect(() => {
    if (!notice || notice.kind === "error") return;
    const timer = setTimeout(() => setNotice((n) => (n?.id === notice.id ? null : n)), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  // ---- derived ---------------------------------------------------------------
  const layouts = useMemo(() => store.allLayouts(custom), [custom]);
  const savedLayout = layouts.find((l) => l.id === settings.layoutId) ?? layouts[0];
  const draft = editor?.draft;
  const draftUsable = !!draft && draft.cols > 0 && draft.rows > 0 && draft.labelWidth > 0 && draft.labelHeight > 0 && draft.cols <= 20 && draft.rows <= 40;
  const layout = draftUsable ? draft! : savedLayout;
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

  const updateSettings = (patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch }));
  const state: AppState = { settings, updateSettings, list, setList, custom, setCustom, layouts, notify };

  // ---- actions ---------------------------------------------------------------
  function toggleUsed(index: number) {
    const o = settings.options;
    const used = new Set(o.usedSlots);
    let skip = o.skip;
    if (index < skip) {
      for (let i = 0; i < skip; i++) used.add(i);
      skip = 0;
    }
    if (used.has(index)) used.delete(index);
    else used.add(index);
    updateSettings({ options: { ...o, skip, usedSlots: [...used].filter((i) => i < perPage(layout)).sort((a, b) => a - b) } });
  }

  function addAddresses(addresses: Address[], replace: boolean) {
    const next = replace ? addresses : [...list.addresses, ...addresses];
    setList({ addresses: next, excluded: replace ? [] : list.excluded });
  }

  function onFetched(r: FetchResult, labelNames: string[]) {
    const keep = list.addresses.filter((a) => a.source !== "google" || a.edited);
    setWithoutAddress(r.withoutAddress);
    if (list.addresses.length && keep.length && !confirm(t("google.replaceConfirm"))) {
      const known = new Set(list.addresses.map((a) => a.id));
      const fresh = r.addresses.filter((a) => !known.has(a.id));
      setList({ ...list, addresses: [...list.addresses, ...fresh] });
      return notify("ok", t("google.added", { n: fresh.length }));
    }
    const editedById = new Map(keep.filter((a) => a.source === "google").map((a) => [a.id, a]));
    const manual = keep.filter((a) => a.source !== "google");
    const merged = [...manual, ...r.addresses.map((a) => editedById.get(a.id) ?? a)];
    setList({ addresses: merged, excluded: list.excluded.filter((id) => merged.some((a) => a.id === id)) });
    notify("ok", t("google.fetched", { n: r.addresses.length, labels: labelNames.join(", ") }));
  }

  const calibrationCaption = () =>
    t("calib.caption", {
      sheet: savedLayout.name,
      cols: savedLayout.cols,
      rows: savedLayout.rows,
      x: `${options.offsetX >= 0 ? "+" : ""}${i18n.num(options.offsetX, 1)}`,
      y: `${options.offsetY >= 0 ? "+" : ""}${i18n.num(options.offsetY, 1)}`,
    });
  const makeDoc = (kind: "labels" | "calibration") =>
    kind === "labels" ? renderPdf(selected, savedLayout, options, `${t("app.title")} ${timestamp()}`) : renderCalibrationPdf(savedLayout, options, calibrationCaption());

  async function doPrint(kind: "labels" | "calibration") {
    setPrinting(true);
    try {
      const how = await printPdfBlob(pdfBlob(makeDoc(kind)));
      notify("info", how === "tab" ? t("print.tabHint") : t("print.dialogHint"));
    } catch (e) {
      notify("error", errorText(e, t));
    } finally {
      setPrinting(false);
    }
  }

  function download(kind: "labels" | "calibration") {
    const base = kind === "labels" ? t("app.title") : t("actions.calibration");
    downloadBlob(pdfBlob(makeDoc(kind)), `${base.toLowerCase().replace(/\s+/g, "-")}-${kind === "labels" ? timestamp() : savedLayout.id}.pdf`);
  }

  const busyEditing = !!editor;

  return (
    <I18nContext.Provider value={i18n}>
      <AppContext.Provider value={state}>
        <div class="app">
          <header class="topbar">
            <div class="brand">
              <span class="logo" aria-hidden="true">
                <Icon name="mail" size={22} />
              </span>
              <div>
                <h1>{t("app.title")}</h1>
                <p>{t("app.tagline")}</p>
              </div>
            </div>
            <div class="topbar-right">
              <PrivacyPill />
              <label class="lang-select" title={t("lang.label")}>
                <Icon name="globe" size={16} />
                <select value={settings.lang ?? ""} onChange={(e) => i18n.setLang(((e.target as HTMLSelectElement).value || null) as Lang | null)} aria-label={t("lang.label")}>
                  <option value="">
                    {LANGUAGES.find((l) => l.code === detectLang(browserLangs))!.name} · auto
                  </option>
                  {LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </header>

          {!settings.privacyAck && <PrivacyBanner />}

          {notice && (
            <div class={`toast ${notice.kind}`} role={notice.kind === "error" ? "alert" : "status"}>
              <Icon name={notice.kind === "error" ? "alert" : notice.kind === "ok" ? "check" : "info"} />
              <span class="grow">{notice.text}</span>
              <Button variant="ghost" size="sm" icon="x" onClick={() => setNotice(null)} aria-label={t("common.close")} />
            </div>
          )}

          <main class="layout">
            <div class="col">
              <Card step={1} title={t("recipients.title")}>
                <Tabs
                  value={tab}
                  onChange={setTab}
                  tabs={[
                    { key: "google", label: t("source.google"), icon: "contacts" },
                    { key: "file", label: t("source.file"), icon: "file" },
                    { key: "paste", label: t("source.paste"), icon: "clipboard" },
                  ]}
                />
                <div class="tab-panel">
                  {tab === "google" && <GoogleSource onFetched={onFetched} />}
                  {tab === "file" && <FileSource onRows={(rows, source) => setImporting({ rows, source })} />}
                  {tab === "paste" && (
                    <PasteSource
                      onRows={(rows, source) => setImporting({ rows, source })}
                      onBlocks={(addresses) => {
                        addAddresses(addresses, false);
                        notify("ok", t("paste.added", { n: addresses.length }));
                      }}
                    />
                  )}
                </div>
                <div class="divider" />
                <RecipientList withoutAddress={withoutAddress} />
              </Card>
            </div>

            <div class="col">
              <Card step={2} title={t("sheet.title")}>
                {editor ? (
                  <SheetEditor
                    draft={editor.draft}
                    isNew={editor.isNew}
                    existingIds={custom.map((c) => c.id)}
                    onChange={(d) => setEditor({ ...editor, draft: d })}
                    onCancel={() => setEditor(null)}
                    onSave={(l) => {
                      setCustom([...custom.filter((c) => c.id !== l.id), l]);
                      updateSettings({ layoutId: l.id, options: { ...settings.options, usedSlots: [] } });
                      setEditor(null);
                      notify("ok", t("sheet.saved", { name: l.name }));
                    }}
                  />
                ) : (
                  <SheetPicker onEdit={(d, isNew) => setEditor({ draft: d, isNew })} />
                )}
                <Disclosure title={t("opts.title")} icon="sliders">
                  <PrintOptions />
                </Disclosure>
              </Card>

              <Card
                step={3}
                title={t("preview.title")}
                actions={
                  <span class="muted small">
                    {t("preview.labels", { n: labelCount })} · {t("preview.sheets", { n: pages.length })}
                  </span>
                }
              >
                <Preview layout={layout} pages={pages} options={options} onToggleUsed={toggleUsed} />
                <p class="hint center">{t("preview.clickHint")}</p>
                {truncated > 0 && (
                  <p class="callout warn small">
                    <Icon name="alert" size={15} /> {t("preview.truncated", { n: truncated })}
                  </p>
                )}
              </Card>

              <StampsCard recipients={selected} />
            </div>
          </main>

          <Footer />

          <div class="actionbar">
            <div class="actionbar-inner">
              <Toggle checked={outline} onChange={setOutline} title={t("actions.outlineHint")}>
                {t("actions.outline")}
              </Toggle>
              <div class="calib" title={t("actions.calibration")}>
                <Icon name="target" size={16} />
                <span class="muted small">{t("actions.calibration")}</span>
                <Button variant="ghost" size="sm" disabled={printing || busyEditing} onClick={() => doPrint("calibration")}>
                  {t("actions.print")}
                </Button>
                <Button variant="ghost" size="sm" disabled={busyEditing} onClick={() => download("calibration")}>
                  {t("actions.pdf")}
                </Button>
              </div>
              <span class="grow" />
              {busyEditing && <span class="muted small">{t("editor.finishFirst")}</span>}
              <Button icon="download" disabled={!selected.length || busyEditing} onClick={() => download("labels")}>
                {t("actions.download")}
              </Button>
              <Button variant="primary" size="lg" icon="printer" disabled={!selected.length || printing || busyEditing} onClick={() => doPrint("labels")}>
                {labelCount ? t("actions.printN", { n: labelCount }) : t("actions.print")}
              </Button>
            </div>
          </div>

          {importing && (
            <ImportDialog
              rows={importing.rows}
              source={importing.source}
              onClose={() => setImporting(null)}
              onImport={(addresses, replace) => {
                addAddresses(addresses, replace);
                setImporting(null);
                notify("ok", t("import.done", { n: addresses.length }));
              }}
            />
          )}
        </div>
      </AppContext.Provider>
    </I18nContext.Provider>
  );
}
