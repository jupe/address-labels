/** Save everything to one file and restore it, e.g. on another device or in the offline copy. */
import { useState } from "preact/hooks";
import { exportBackup, parseBackup, restoreBackup, summarizeBackup, type Backup, type BackupSummary } from "../core/storage";
import { useI18n } from "../i18n";
import { downloadText, pickFile, timestamp } from "./files";
import { Icon } from "./icons";
import { Button, Dialog } from "./kit";
import { errorText, useApp } from "./state";

export function BackupDialog({ onClose }: { onClose: () => void }) {
  const { t, locale } = useI18n();
  const { notify } = useApp();
  const [pending, setPending] = useState<{ backup: Backup; summary: BackupSummary } | null>(null);

  function save() {
    downloadText(JSON.stringify(exportBackup()), `address-labels-backup-${timestamp()}.json`, "application/json");
    notify("ok", t("backup.saved"));
  }

  async function choose() {
    const file = await pickFile(".json,application/json");
    if (!file) return;
    try {
      const backup = parseBackup(await file.text());
      setPending({ backup, summary: summarizeBackup(backup) });
    } catch (e) {
      setPending(null);
      notify("error", errorText(e, t));
    }
  }

  function restore(mode: "replace" | "merge") {
    if (!pending) return;
    if (mode === "replace" && !confirm(t("backup.replaceConfirm"))) return;
    if (!restoreBackup(pending.backup, mode)) return notify("error", t("backup.full"));
    location.reload();
  }

  const s = pending?.summary;
  const when = s?.created
    ? new Intl.DateTimeFormat(locale, { day: "numeric", month: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }).format(
        new Date(s.created),
      )
    : "";

  return (
    <Dialog open title={t("backup.title")} onClose={onClose}>
      <div class="stack backup">
        <section class="stack tight">
          <h3>{t("backup.saveTitle")}</h3>
          <p class="muted">{t("backup.saveText")}</p>
          <div>
            <Button variant="primary" icon="download" onClick={save}>
              {t("backup.save")}
            </Button>
          </div>
          <p class="hint">
            <Icon name="shield" size={14} /> {t("backup.privacy")}
          </p>
        </section>
        <hr />
        <section class="stack tight">
          <h3>{t("backup.restoreTitle")}</h3>
          <p class="muted">{t("backup.restoreText")}</p>
          <div>
            <Button icon="upload" onClick={choose}>
              {t("backup.choose")}
            </Button>
          </div>
          {s && (
            <div class="backup-summary">
              <p>
                <strong>{t("backup.summary", { date: when })}</strong>
                <br />
                {[
                  t("backup.lists", { n: s.lists }),
                  t("backup.addresses", { n: s.addresses }),
                  ...(s.layouts ? [t("backup.layouts", { n: s.layouts })] : []),
                  ...(s.font ? [t("backup.font")] : []),
                ].join(" · ")}
              </p>
              <div class="row wrap">
                <Button variant="primary" icon="plus" onClick={() => restore("merge")}>
                  {t("backup.merge")}
                </Button>
                <Button variant="danger" icon="refresh" onClick={() => restore("replace")}>
                  {t("backup.replace")}
                </Button>
              </div>
              <p class="hint">{t("backup.modesHint")}</p>
            </div>
          )}
        </section>
      </div>
    </Dialog>
  );
}
