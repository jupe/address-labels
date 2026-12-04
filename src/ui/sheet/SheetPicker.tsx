import { useMemo, useState } from "preact/hooks";
import { marginLeft, marginTop, matchesQuery, pageSize, perPage, DEFAULT_PADDING, type Layout } from "../../core/layout";
import { exportLayouts, importLayouts } from "../../core/storage";
import { useI18n } from "../../i18n";
import { downloadText, pickFile } from "../files";
import { Icon } from "../icons";
import { Button, focusOnce } from "../kit";
import { useApp } from "../state";

export function SheetPicker({ onEdit }: { onEdit: (draft: Layout, isNew: boolean) => void }) {
  const { t, num } = useI18n();
  const { layouts, settings, updateSettings, custom, setCustom, notify } = useApp();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [maker, setMaker] = useState("");
  const [perSheet, setPerSheet] = useState("");
  const selected = layouts.find((l) => l.id === settings.layoutId) ?? layouts[0];

  const makerOf = (l: Layout) => (l.builtin ? (l.manufacturer ?? "") : t("sheet.makerCustom"));
  const makers = useMemo(() => [...new Set(layouts.map(makerOf))].filter(Boolean), [layouts, t]);
  const counts = useMemo(() => [...new Set(layouts.map(perPage))].sort((a, b) => a - b), [layouts]);
  const filtered = layouts.filter(
    (l) => matchesQuery(l, query) && (!maker || makerOf(l) === maker) && (!perSheet || perPage(l) === Number(perSheet)),
  );
  // Built-in names carry Finnish-style decimals ("63,5"); show them in the UI language.
  const title = (l: Layout) => (l.builtin ? l.name.replace(/(\d+),(\d+)/g, (_, a, b) => num(Number(`${a}.${b}`))) : l.name);
  const size = (l: Layout) => `${num(l.labelWidth)} × ${num(l.labelHeight)} mm`;

  function select(id: string) {
    updateSettings({ layoutId: id, options: { ...settings.options, usedSlots: [] } });
    setOpen(false);
  }

  function newSheet(base?: Layout) {
    const draft: Layout = base
      ? {
          ...base,
          id: "",
          name: `${base.name} ${t("sheet.customSuffix")}`,
          builtin: false,
          codes: [],
          manufacturer: "",
          marginLeft: base.marginLeft ?? null,
          marginTop: base.marginTop ?? null,
        }
      : {
          id: "",
          name: t("sheet.newName"),
          page: "A4",
          cols: 3,
          rows: 8,
          labelWidth: 70,
          labelHeight: 36,
          hGap: 0,
          vGap: 0,
          padding: DEFAULT_PADDING,
          builtin: false,
        };
    onEdit(draft, true);
    setOpen(false);
  }

  async function importFile() {
    const f = await pickFile(".json,application/json");
    if (!f) return;
    try {
      const r = importLayouts(await f.text());
      setCustom([...custom.filter((c) => !r.layouts.some((l) => l.id === c.id)), ...r.layouts]);
      notify(
        r.layouts.length ? "ok" : "error",
        [t("sheet.imported", { n: r.layouts.length }), r.rejected ? t("sheet.importRejected", { n: r.rejected }) : ""].join(" "),
      );
    } catch {
      notify("error", t("sheet.importInvalid"));
    }
  }

  return (
    <div class="sheet-picker">
      <button type="button" class="sheet-current" onClick={() => setOpen(!open)} aria-expanded={open}>
        <SheetIcon layout={selected} />
        <span class="grow">
          <strong>{title(selected)}</strong>
          <span class="muted">
            {t("sheet.labels", { n: perPage(selected) })} · {selected.cols}×{selected.rows} · {size(selected)} · {selected.page}
          </span>
        </span>
        <Icon name="chevronDown" class={`chev ${open ? "up" : ""}`} />
      </button>

      {open && (
        <div class="sheet-dropdown">
          <div class="row filters">
            <div class="search-box grow">
              <Icon name="search" size={16} />
              <input
                type="search"
                placeholder={t("sheet.search")}
                value={query}
                ref={focusOnce}
                onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
              />
            </div>
            <select value={maker} onChange={(e) => setMaker((e.target as HTMLSelectElement).value)} aria-label={t("sheet.allMakers")}>
              <option value="">{t("sheet.allMakers")}</option>
              {makers.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
            <select value={perSheet} onChange={(e) => setPerSheet((e.target as HTMLSelectElement).value)} aria-label={t("sheet.anyCount")}>
              <option value="">{t("sheet.anyCount")}</option>
              {counts.map((c) => (
                <option key={c} value={c}>
                  {t("sheet.perSheet", { n: c })}
                </option>
              ))}
            </select>
          </div>
          <ul class="sheet-list">
            {filtered.map((l) => (
              <li key={l.id}>
                <button type="button" class={`sheet-item ${l.id === selected.id ? "active" : ""}`} onClick={() => select(l.id)}>
                  <SheetIcon layout={l} />
                  <span class="grow">
                    <strong>{title(l)}</strong>
                    <span class="muted">
                      {t("sheet.labels", { n: perPage(l) })} · {l.cols}×{l.rows} · {size(l)} · {l.page}
                      {l.codes && l.codes.length > 1 && <> · {t("sheet.also", { codes: l.codes.slice(1).join(", ") })}</>}
                    </span>
                  </span>
                  {!l.builtin && <span class="tag">{t("sheet.custom")}</span>}
                  {l.id === selected.id && <Icon name="check" class="accent" />}
                </button>
              </li>
            ))}
            {!filtered.length && <li class="muted pad">{t("sheet.noMatch")}</li>}
          </ul>
          <div class="row">
            <Button size="sm" icon="plus" onClick={() => newSheet()}>
              {t("sheet.create")}
            </Button>
            <Button size="sm" icon="copy" onClick={() => newSheet(selected)}>
              {t("sheet.copy")}
            </Button>
            <span class="grow" />
            <Button variant="ghost" size="sm" icon="upload" onClick={importFile}>
              {t("sheet.import")}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              icon="download"
              disabled={!custom.length}
              onClick={() => downloadText(exportLayouts(custom), "label-sheets.json", "application/json")}
            >
              {t("sheet.export")}
            </Button>
          </div>
        </div>
      )}

      {!selected.builtin && !open && (
        <div class="row">
          <Button size="sm" icon="pencil" onClick={() => onEdit({ ...selected }, false)}>
            {t("sheet.edit")}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            icon="trash"
            class="danger"
            onClick={() => {
              if (!confirm(t("sheet.deleteConfirm", { name: selected.name }))) return;
              setCustom(custom.filter((c) => c.id !== selected.id));
              updateSettings({ layoutId: layouts[0].id });
            }}
          >
            {t("common.delete")}
          </Button>
        </div>
      )}
    </div>
  );
}

export function SheetIcon({ layout: l }: { layout: Layout }) {
  const [pw, ph] = pageSize(l);
  const left = marginLeft(l);
  const top = marginTop(l);
  const cells = [];
  for (let r = 0; r < Math.min(l.rows, 40); r++)
    for (let c = 0; c < Math.min(l.cols, 20); c++)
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
