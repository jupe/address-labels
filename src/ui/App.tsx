import { useEffect, useMemo, useState } from "preact/hooks";
import { carryAlternative, type Address } from "../core/address";
import { activeList, setSent, updateList, type RecipientList as RecipientListData } from "../core/lists";
import { hiddenIds } from "../core/households";
import { sortAddresses } from "../core/sort";
import { guessHomeCountry } from "../core/countries";
import { perPage, type Layout } from "../core/layout";
import { measure, pdfBlob, renderCalibrationPdf, renderPdf, setCustomFont as useFontInPdf, type CustomFont } from "../core/pdf";
import { normalizeOptions, planPages } from "../core/plan";
import { DEFAULT_LAYOUT_ID } from "../core/presets";
import { currencyFor, summarizeStamps } from "../core/stamps";
import type { Rows } from "../core/spreadsheet";
import * as store from "../core/storage";
import type { Settings } from "../core/storage";
import type { FetchResult } from "../google/contacts";
import { detectLang, I18nContext, isLang, LANGUAGES, makeI18n, type Lang } from "../i18n";
import { downloadBlob, printPdfBlob, timestamp } from "./files";
import { fontStack, registerFontFace } from "./fonts";
import { useInstallPrompt } from "./pwa";
import { Icon } from "./icons";
import { Button, Card, Tabs, Toggle } from "./kit";
import { Preview } from "./Preview";
import { Footer, PrivacyBanner, PrivacyPill } from "./Privacy";
import { GoogleSource } from "./recipients/GoogleSource";
import { isLocalFile } from "./offline";
import { ImportDialog } from "./recipients/ImportDialog";
import { FileSource, PasteSource, PhoneSource, useCanPickContacts, type OnContacts } from "./recipients/ImportSources";
import { RecipientList } from "./recipients/RecipientList";
import { PrintOptions } from "./sheet/PrintOptions";
import { SheetEditor } from "./sheet/SheetEditor";
import { SheetPicker } from "./sheet/SheetPicker";
import { AppContext, errorText, type AppState, type Notice, type NoticeAction, type NoticeKind } from "./state";
import { StampsCard } from "./Stamps";

const browserLangs = typeof navigator !== "undefined" ? (navigator.languages ?? [navigator.language]) : ["en"];

store.migrateLegacyKeys();

function initialSettings(): Settings {
  const home = guessHomeCountry(browserLangs);
  return store.loadSettings({
    homeCountry: home,
    currency: currencyFor(home),
    layoutId: home === "US" || home === "CA" ? "avery-5160" : DEFAULT_LAYOUT_ID,
  });
}

type SourceTab = "google" | "phone" | "file" | "paste";

const STEPS = ["recipients", "sheet", "preview", "stamps"] as const;
type Step = (typeof STEPS)[number];
const stepFromHash = (): Step => {
  const h = typeof location !== "undefined" ? location.hash.slice(1) : "";
  return (STEPS as readonly string[]).includes(h) ? (h as Step) : "recipients";
};

export function App() {
  const [settings, setSettings] = useState(initialSettings);
  const [custom, setCustom] = useState(store.loadCustomLayouts);
  const [lists, setLists] = useState(store.loadLists);
  const list = activeList(lists);
  /** Change the active list; fields left out keep their value. */
  const setList = (patch: Partial<RecipientListData>) => setLists((s) => updateList(s, { ...activeList(s), ...patch }));
  const [customFont, setCustomFontState] = useState<CustomFont | null>(() => {
    const f = store.loadCustomFont();
    useFontInPdf(f);
    return f;
  });
  const [fontVersion, setFontVersion] = useState(0);
  useEffect(() => {
    registerFontFace(customFont)
      .catch(() => undefined)
      .finally(() => setFontVersion((v) => v + 1));
  }, [customFont]);
  const setCustomFont = (f: CustomFont | null): boolean => {
    if (!store.saveCustomFont(f)) return false;
    useFontInPdf(f);
    setCustomFontState(f);
    return true;
  };
  const [notice, setNotice] = useState<Notice | null>(null);
  const [withoutAddress, setWithoutAddress] = useState<string[]>([]);
  const canPick = useCanPickContacts();
  const [tab, setTab] = useState<SourceTab>(isLocalFile() ? "file" : "google");
  const [step, setStepState] = useState<Step>(stepFromHash);
  const install = useInstallPrompt();
  const setStep = (s: Step) => {
    setStepState(s);
    history.replaceState(null, "", `#${s}`);
    window.scrollTo({ top: 0 });
  };
  useEffect(() => {
    const onHash = () => setStepState(stepFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const [importing, setImporting] = useState<{ rows: Rows; source: string } | null>(null);
  const [editor, setEditor] = useState<{ draft: Layout; isNew: boolean } | null>(null);
  const [outline, setOutline] = useState(false);
  const [printing, setPrinting] = useState(false);

  useEffect(() => store.saveSettings(settings), [settings]);
  useEffect(() => store.saveCustomLayouts(custom), [custom]);
  useEffect(() => store.saveLists(lists), [lists]);

  // ---- language -----------------------------------------------------------
  const lang: Lang = isLang(settings.lang) ? settings.lang : detectLang(browserLangs);
  const i18n = useMemo(() => makeI18n(lang, (l) => setSettings((s) => ({ ...s, lang: l }))), [lang]);
  const { t } = i18n;
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t("app.title");
  }, [lang, t]);

  // ---- notices --------------------------------------------------------------
  const notify = (kind: NoticeKind, text: string, action?: NoticeAction) => setNotice({ kind, text, action, id: Date.now() });
  useEffect(() => {
    if (!notice || notice.kind === "error") return;
    const timer = setTimeout(() => setNotice((n) => (n?.id === notice.id ? null : n)), notice.action ? 20000 : 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  // ---- derived ---------------------------------------------------------------
  const layouts = useMemo(() => store.allLayouts(custom), [custom]);
  const savedLayout = layouts.find((l) => l.id === settings.layoutId) ?? layouts[0];
  const draft = editor?.draft;
  const draftUsable =
    !!draft && draft.cols > 0 && draft.rows > 0 && draft.labelWidth > 0 && draft.labelHeight > 0 && draft.cols <= 20 && draft.rows <= 40;
  const layout = draftUsable ? draft! : savedLayout;
  const options = useMemo(() => {
    const o = normalizeOptions({ ...settings.options, outline });
    // A saved "custom" choice falls back to Helvetica when the font was removed.
    return o.fontFamily === "custom" && !customFont ? { ...o, fontFamily: "helvetica" as const } : o;
  }, [settings.options, outline, customFont]);
  const excluded = useMemo(() => new Set(list.excluded), [list.excluded]);
  const sorted = useMemo(
    () => sortAddresses(list.addresses, settings.sort, settings.options.homeCountry, lang),
    [list.addresses, settings.sort, settings.options.homeCountry, lang],
  );
  const selected = useMemo(() => sorted.filter((a) => !excluded.has(a.id)), [sorted, excluded]);
  const pages = useMemo(() => {
    try {
      return planPages(selected, layout, options, measure(options.fontFamily));
    } catch {
      return planPages([], savedLayout, options, measure(options.fontFamily));
    }
    // customFont: re-plan with new metrics when the user's font changes.
  }, [selected, layout, savedLayout, options, customFont]);
  const truncated = pages.flatMap((p) => p.labels).filter((l) => l.text?.truncated).length;
  const labelCount = selected.length * options.copies;
  const stampsNeeded = useMemo(
    () => summarizeStamps(selected, settings.options.homeCountry, settings.stamps).totalToBuy,
    [selected, settings.options.homeCountry, settings.stamps],
  );

  const updateSettings = (patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch }));
  const state: AppState = {
    settings,
    updateSettings,
    list,
    setList,
    lists,
    setLists,
    sorted,
    custom,
    setCustom,
    layouts,
    customFont,
    setCustomFont,
    notify,
  };
  const labelFont = fontStack(options.fontFamily, !!customFont);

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

  const onContacts: OnContacts = (r) => {
    // A contact already on the list (same vCard UID) is not added twice.
    const known = new Set([...list.addresses.map((a) => a.id), ...hiddenIds(list)]);
    const fresh = r.addresses.filter((a) => !known.has(a.id));
    addAddresses(fresh, false);
    setWithoutAddress(r.withoutAddress);
    if (r.addresses.length && !fresh.length) notify("info", t("contacts.allKnown"));
    else notify("ok", t("contacts.added", { n: fresh.length }));
  };

  function onFetched(fetched: FetchResult, labelNames: string[]) {
    // People combined into a household label, or removed as duplicates, are not added back.
    const hidden = hiddenIds(list);
    const r = { ...fetched, addresses: fetched.addresses.filter((a) => !hidden.has(a.id)) };
    const keep = list.addresses.filter((a) => a.source !== "google" || a.edited);
    setWithoutAddress(r.withoutAddress);
    if (list.addresses.length && keep.length && !confirm(t("google.replaceConfirm"))) {
      const known = new Set(list.addresses.map((a) => a.id));
      const fresh = r.addresses.filter((a) => !known.has(a.id));
      setList({ ...list, addresses: [...list.addresses, ...fresh] });
      return notify("ok", t("google.added", { n: fresh.length }));
    }
    const editedById = new Map(keep.filter((a) => a.source === "google").map((a) => [a.id, a]));
    const previousById = new Map(list.addresses.map((a) => [a.id, a]));
    const manual = keep.filter((a) => a.source !== "google");
    const merged = [
      ...manual,
      ...r.addresses.map((a) => {
        const prev = previousById.get(a.id);
        return editedById.get(a.id) ?? (prev ? carryAlternative(prev, a) : a);
      }),
    ];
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
    kind === "labels"
      ? renderPdf(selected, savedLayout, options, `${t("app.title")} ${timestamp()}`)
      : renderCalibrationPdf(savedLayout, options, calibrationCaption());

  async function doPrint(kind: "labels" | "calibration") {
    setPrinting(true);
    try {
      const how = await printPdfBlob(pdfBlob(makeDoc(kind)));
      notify("info", how === "tab" ? t("print.tabHint") : t("print.dialogHint"), kind === "labels" ? markSentAction() : undefined);
    } catch (e) {
      notify("error", errorText(e, t));
    } finally {
      setPrinting(false);
    }
  }

  function download(kind: "labels" | "calibration") {
    const base = kind === "labels" ? t("app.title") : t("actions.calibration");
    downloadBlob(
      pdfBlob(makeDoc(kind)),
      `${base.toLowerCase().replace(/\s+/g, "-")}-${kind === "labels" ? timestamp() : savedLayout.id}.pdf`,
    );
    const action = kind === "labels" ? markSentAction() : undefined;
    if (action) notify("info", t("sent.downloaded"), action);
  }

  /** After printing, offer to mark the printed recipients as sent (if any are not yet). */
  function markSentAction(): NoticeAction | undefined {
    const ids = selected.filter((a) => !list.sent[a.id]).map((a) => a.id);
    if (!ids.length) return undefined;
    const listId = list.id;
    return {
      label: t("sent.markPrinted", { n: ids.length }),
      run: () => {
        setLists((s) => {
          const l = s.lists.find((x) => x.id === listId);
          return l ? updateList(s, setSent(l, ids, true)) : s;
        });
        notify("ok", t("sent.marked", { n: ids.length }));
      },
    };
  }

  const busyEditing = !!editor;

  // ---- steps ----------------------------------------------------------------
  const stepIndex = STEPS.indexOf(step);
  const stepTitle = (k: Step) =>
    t(k === "recipients" ? "recipients.title" : k === "sheet" ? "sheet.title" : k === "preview" ? "preview.title" : "stamps.title");
  const stepSub: Record<Step, string> = {
    recipients: `${lists.lists.length > 1 ? `${list.name || t("lists.untitled")} · ` : ""}${
      list.addresses.length ? t("list.selected", { selected: selected.length, total: list.addresses.length }) : t("nav.empty")
    }`,
    sheet: `${i18n.num(layout.labelWidth)} × ${i18n.num(layout.labelHeight)} mm · ${t("preview.labels", { n: perPage(layout) })}`,
    preview: `${t("preview.labels", { n: labelCount })} · ${t("preview.sheets", { n: pages.length })}`,
    stamps: t("nav.stamps", { n: stampsNeeded }),
  };
  const stepDone: Record<Step, boolean> = { recipients: selected.length > 0, sheet: selected.length > 0, preview: false, stamps: false };

  const previewCard = (
    <Card icon="eye" title={t("preview.title")} actions={<span class="muted small">{stepSub.preview}</span>}>
      <Preview layout={layout} pages={pages} options={options} onToggleUsed={toggleUsed} />
      <p class="hint center">{t("preview.clickHint")}</p>
      {truncated > 0 && (
        <p class="callout warn small">
          <Icon name="alert" size={15} /> {t("preview.truncated", { n: truncated })}
        </p>
      )}
    </Card>
  );

  return (
    <I18nContext.Provider value={i18n}>
      <AppContext.Provider value={state}>
        <div class="app" style={{ "--label-font": labelFont }} data-font-version={fontVersion}>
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
              {install && (
                <Button size="sm" icon="install" class="install-btn" title={t("pwa.installTitle")} onClick={install}>
                  <span>{t("pwa.install")}</span>
                </Button>
              )}
              <PrivacyPill />
              <label class="lang-select" title={t("lang.label")}>
                <Icon name="globe" size={16} />
                <select
                  value={settings.lang ?? ""}
                  onChange={(e) => i18n.setLang(((e.target as HTMLSelectElement).value || null) as Lang | null)}
                  aria-label={t("lang.label")}
                >
                  <option value="">{LANGUAGES.find((l) => l.code === detectLang(browserLangs))!.name} · auto</option>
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
              {notice.action && (
                <Button
                  size="sm"
                  icon="send"
                  onClick={() => {
                    const run = notice.action!.run;
                    setNotice(null);
                    run();
                  }}
                >
                  {notice.action.label}
                </Button>
              )}
              <Button variant="ghost" size="sm" icon="x" onClick={() => setNotice(null)} aria-label={t("common.close")} />
            </div>
          )}

          <nav class="steps" aria-label={t("nav.label")}>
            <div class="steps-inner" role="tablist">
              {STEPS.map((k, i) => (
                <button
                  key={k}
                  role="tab"
                  aria-selected={step === k}
                  class={`step-tab ${step === k ? "active" : ""} ${stepDone[k] ? "done" : ""}`}
                  onClick={() => setStep(k)}
                >
                  <span class="step-num">{stepDone[k] && step !== k ? <Icon name="check" size={14} /> : i + 1}</span>
                  <span class="step-text">
                    <span class="step-title">{stepTitle(k)}</span>
                    <span class="step-sub">{stepSub[k]}</span>
                  </span>
                </button>
              ))}
            </div>
          </nav>

          <main class={`layout panel-${step}`}>
            {step === "recipients" && (
              <div class="grid-2">
                <Card icon="plus" title={t("recipients.add")}>
                  <Tabs
                    value={tab}
                    onChange={setTab}
                    tabs={[
                      { key: "google", label: t("source.google"), icon: "contacts" },
                      ...(canPick ? [{ key: "phone" as const, label: t("source.phone"), icon: "phone" as const }] : []),
                      { key: "file", label: t("source.file"), icon: "file" },
                      { key: "paste", label: t("source.paste"), icon: "clipboard" },
                    ]}
                  />
                  <div class="tab-panel">
                    {tab === "google" && <GoogleSource onFetched={onFetched} />}
                    {tab === "phone" && <PhoneSource onContacts={onContacts} />}
                    {tab === "file" && <FileSource onRows={(rows, source) => setImporting({ rows, source })} onContacts={onContacts} />}
                    {tab === "paste" && (
                      <PasteSource
                        onRows={(rows, source) => setImporting({ rows, source })}
                        onContacts={onContacts}
                        onBlocks={(addresses) => {
                          addAddresses(addresses, false);
                          notify("ok", t("paste.added", { n: addresses.length }));
                        }}
                      />
                    )}
                  </div>
                </Card>
                <Card icon="users" title={t("recipients.list")} actions={<span class="muted small">{stepSub.recipients}</span>}>
                  <RecipientList withoutAddress={withoutAddress} />
                </Card>
              </div>
            )}

            {step === "sheet" && (
              <div class="grid-2">
                <div class="col">
                  <Card icon="grid" title={t("sheet.title")}>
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
                  </Card>
                  <Card icon="sliders" title={t("opts.title")}>
                    <PrintOptions />
                  </Card>
                </div>
                <div class="sticky-side">{previewCard}</div>
              </div>
            )}

            {step === "preview" && <div class="narrow">{previewCard}</div>}

            {step === "stamps" && (
              <div class="narrow">
                <StampsCard recipients={selected} />
              </div>
            )}

            <div class="panel-nav">
              {stepIndex > 0 ? (
                <Button variant="ghost" icon="chevronLeft" onClick={() => setStep(STEPS[stepIndex - 1])}>
                  {t("nav.back")}
                </Button>
              ) : (
                <span />
              )}
              {stepIndex < STEPS.length - 1 && (
                <Button onClick={() => setStep(STEPS[stepIndex + 1])}>
                  {t("nav.next", { step: stepTitle(STEPS[stepIndex + 1]) })}
                  <Icon name="chevronRight" size={16} />
                </Button>
              )}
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
              <Button
                variant="primary"
                size="lg"
                icon="printer"
                disabled={!selected.length || printing || busyEditing}
                onClick={() => doPrint("labels")}
              >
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
