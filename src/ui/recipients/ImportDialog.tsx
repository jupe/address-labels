import { useMemo, useState } from "preact/hooks";
import type { Address } from "../../core/address";
import { COLUMN_FIELDS, guessMapping, rowsToAddresses, type ColumnField, type Mapping } from "../../core/importer";
import type { Rows } from "../../core/spreadsheet";
import { useI18n, type Key } from "../../i18n";
import { Button, Dialog } from "../kit";
import { useApp } from "../state";

const PREVIEW_ROWS = 6;

export function ImportDialog({
  rows,
  source,
  onClose,
  onImport,
}: {
  rows: Rows;
  source: string;
  onClose: () => void;
  onImport: (addresses: Address[], replace: boolean) => void;
}) {
  const { t } = useI18n();
  const { settings, list } = useApp();
  const [mapping, setMapping] = useState<Mapping>(() => guessMapping(rows));
  const [replace, setReplace] = useState(list.addresses.length === 0);

  const result = useMemo(
    () => rowsToAddresses(rows, mapping, settings.options.homeCountry, source),
    [rows, mapping, settings.options.homeCountry, source],
  );
  const width = mapping.fields.length;
  const body = mapping.hasHeader ? rows.slice(1) : rows;
  const shown = body.slice(0, PREVIEW_ROWS);
  const useful = mapping.fields.some((f) => f !== "ignore");

  const setField = (i: number, f: ColumnField) => setMapping({ ...mapping, fields: mapping.fields.map((x, j) => (j === i ? f : x)) });

  return (
    <Dialog
      open
      wide
      title={t("import.title")}
      onClose={onClose}
      footer={
        <>
          <div class="stack tight grow">
            <strong>{t("import.willImport", { n: result.addresses.length })}</strong>
            {result.skipped > 0 && <span class="muted small">{t("import.skipped", { n: result.skipped })}</span>}
          </div>
          <Button variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button
            variant="primary"
            icon="check"
            disabled={!useful || !result.addresses.length}
            onClick={() => onImport(result.addresses, replace)}
          >
            {t("import.do")}
          </Button>
        </>
      }
    >
      <p class="muted">{t("import.intro", { n: body.length })}</p>
      <label class="check">
        <input
          type="checkbox"
          checked={mapping.hasHeader}
          onChange={(e) => setMapping({ ...mapping, hasHeader: (e.target as HTMLInputElement).checked })}
        />
        {t("import.hasHeader")}
      </label>

      <div class="table-scroll">
        <table class="map-table">
          <thead>
            <tr>
              {Array.from({ length: width }, (_, i) => (
                <th key={i}>
                  {mapping.hasHeader && <div class="col-title">{rows[0]?.[i] || "—"}</div>}
                  <select
                    class={mapping.fields[i] === "ignore" ? "ignored" : ""}
                    value={mapping.fields[i]}
                    onChange={(e) => setField(i, (e.target as HTMLSelectElement).value as ColumnField)}
                  >
                    {COLUMN_FIELDS.map((f) => (
                      <option key={f} value={f}>
                        {t(`field.${f}` as Key)}
                      </option>
                    ))}
                  </select>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((r, ri) => (
              <tr key={ri}>
                {Array.from({ length: width }, (_, i) => (
                  <td key={i} class={mapping.fields[i] === "ignore" ? "ignored" : ""}>
                    {r[i] ?? ""}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {body.length > PREVIEW_ROWS && <p class="hint">{t("import.more", { n: body.length - PREVIEW_ROWS })}</p>}
      {!useful && <p class="hint error">{t("import.noFields")}</p>}

      {list.addresses.length > 0 && (
        <div class="segmented" role="radiogroup">
          <label class={!replace ? "on" : ""}>
            <input type="radio" name="mode" checked={!replace} onChange={() => setReplace(false)} />
            {t("import.append")}
          </label>
          <label class={replace ? "on" : ""}>
            <input type="radio" name="mode" checked={replace} onChange={() => setReplace(true)} />
            {t("import.replace")}
          </label>
        </div>
      )}
    </Dialog>
  );
}
