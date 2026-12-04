import { useEffect, useState } from "preact/hooks";
import { emptyAddress, type Address } from "../../core/address";
import { exportCsv } from "../../core/csv";
import { parsePaste } from "../../core/importer";
import { readSpreadsheet, readText, type Rows } from "../../core/spreadsheet";
import { looksLikeVcard, parseVcards, type VcardResult } from "../../core/vcard";
import { canPickAddresses, pickContacts, pickedToAddresses } from "../../core/picked";
import type { Key } from "../../i18n";
import { AppError } from "../../core/errors";
import { useI18n } from "../../i18n";
import { downloadText, pickFile } from "../files";
import { Icon } from "../icons";
import { Button } from "../kit";
import { errorText, useApp } from "../state";
import { csvHeaders } from "./headers";

const ACCEPT =
  ".csv,.vcf,.vcard,text/vcard,text/x-vcard,.tsv,.txt,.xlsx,.xlsm,.ods,.xls,text/csv,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.oasis.opendocument.spreadsheet";

/** Contacts read from a vCard file, pasted vCard text or the phone's contact picker. */
export type OnContacts = (r: VcardResult) => void;

const isVcardFile = (f: File) => /\.(vcf|vcard)$/i.test(f.name) || /vcard/i.test(f.type);

/** "Home" / "Work" / "Other" in the UI language, for contacts with several addresses. */
export function useTypeLabel() {
  const { t } = useI18n();
  return (k: "home" | "work" | "other") => t(`addrType.${k}` as Key);
}

/** Whether the browser offers its contact picker with postal addresses (Chrome on Android). */
export function useCanPickContacts(): boolean {
  const [can, setCan] = useState(false);
  useEffect(() => {
    let live = true;
    void canPickAddresses().then((v) => live && setCan(v));
    return () => {
      live = false;
    };
  }, []);
  return can;
}

export function FileSource({ onRows, onContacts }: { onRows: (rows: Rows, source: string) => void; onContacts: OnContacts }) {
  const { t, lang } = useI18n();
  const { notify } = useApp();
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const typeLabel = useTypeLabel();

  async function read(file: File | null | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      if (isVcardFile(file)) {
        const r = parseVcards(await readText(file), typeLabel);
        if (!r.addresses.length && !r.withoutAddress.length) throw new AppError("import.empty");
        return onContacts(r);
      }
      const rows = await readSpreadsheet(file);
      if (!rows.length) throw new AppError("import.empty");
      onRows(rows, "file");
    } catch (e) {
      notify("error", errorText(e, t));
    } finally {
      setBusy(false);
    }
  }

  function template() {
    const samples: Record<string, Partial<Address>> = {
      fi: { name: "Matti Meikäläinen", street: "Esimerkkikatu 1 A 2", postalCode: "00100", city: "Helsinki" },
      en: { name: "Jane Smith", street: "12 High Street", postalCode: "SW1A 1AA", city: "London", country: "United Kingdom" },
      de: { name: "Erika Mustermann", street: "Hauptstraße 1", postalCode: "10115", city: "Berlin" },
      pt: { name: "Maria Silva", street: "Rua Augusta 100", postalCode: "1100-053", city: "Lisboa" },
    };
    const sample = emptyAddress(samples[lang]);
    downloadText(exportCsv([sample], csvHeaders(t)), `${t("recipients.title").toLowerCase()}.csv`, "text/csv;charset=utf-8");
  }

  return (
    <div class="stack">
      <div
        class={`dropzone ${over ? "over" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          void read(e.dataTransfer?.files?.[0]);
        }}
      >
        <Icon name="upload" size={28} />
        <p>
          <strong>{busy ? t("file.reading") : t("file.drop")}</strong>
          {!busy && (
            <>
              {" "}
              {t("file.or")}{" "}
              <button type="button" class="link" onClick={async () => read(await pickFile(ACCEPT))}>
                {t("file.browse")}
              </button>
            </>
          )}
        </p>
        <p class="hint">{t("file.formats")}</p>
      </div>
      <p class="hint">
        <Icon name="phone" size={14} /> {t("file.vcardHint")}
      </p>
      <div class="row end">
        <Button variant="ghost" size="sm" icon="download" onClick={template}>
          {t("file.template")}
        </Button>
      </div>
    </div>
  );
}

export function PasteSource({
  onRows,
  onBlocks,
  onContacts,
}: {
  onRows: (rows: Rows, source: string) => void;
  onBlocks: (addresses: Address[]) => void;
  onContacts: OnContacts;
}) {
  const { t } = useI18n();
  const { notify, settings } = useApp();
  const [text, setText] = useState("");
  const typeLabel = useTypeLabel();

  function read() {
    if (looksLikeVcard(text)) {
      onContacts(parseVcards(text, typeLabel));
      return setText("");
    }
    const r = parsePaste(text, settings.options.homeCountry);
    if (r.kind === "empty") return notify("info", t("paste.empty"));
    if (r.kind === "table") onRows(r.rows, "paste");
    else onBlocks(r.addresses);
    setText("");
  }

  return (
    <div class="stack">
      <textarea
        class="paste-area"
        rows={7}
        value={text}
        placeholder={t("paste.placeholder")}
        onInput={(e) => setText((e.target as HTMLTextAreaElement).value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) read();
        }}
      />
      <div class="row between">
        <p class="hint grow">{t("paste.hint")}</p>
        <Button variant="primary" icon="check" disabled={!text.trim()} onClick={read}>
          {t("paste.read")}
        </Button>
      </div>
    </div>
  );
}

/** Pick recipients with the phone's own contact picker. */
export function PhoneSource({ onContacts }: { onContacts: OnContacts }) {
  const { t } = useI18n();
  const { notify } = useApp();
  const [busy, setBusy] = useState(false);

  async function pick() {
    setBusy(true);
    try {
      const picked = await pickContacts();
      if (!picked.length) return;
      const r = pickedToAddresses(picked);
      if (!r.addresses.length) return notify("info", t("phone.none"));
      onContacts(r);
    } catch (e) {
      notify("error", errorText(e, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div class="stack">
      <p>{t("phone.intro")}</p>
      <div>
        <Button variant="primary" icon="phone" disabled={busy} onClick={pick}>
          {busy ? t("phone.picking") : t("phone.pick")}
        </Button>
      </div>
      <p class="hint">
        <Icon name="shield" size={14} /> {t("phone.privacy")}
      </p>
    </div>
  );
}
