/** The privacy promise: banner on first visit, dialog on demand, footer line. */
import { useState } from "preact/hooks";
import { clearAll } from "../core/storage";
import { useI18n } from "../i18n";
import { Icon } from "./icons";
import { Button, Dialog } from "./kit";
import { isLocalFile, OFFLINE_FILE, siteUrl } from "./offline";
import { useApp } from "./state";
import { BackupDialog } from "./Backup";

function Points() {
  const { t } = useI18n();
  return (
    <ul class="privacy-points">
      <li>
        <Icon name="lock" />
        <div>
          <strong>{t("privacy.localTitle")}</strong>
          <p>{t("privacy.localText")}</p>
        </div>
      </li>
      <li>
        <Icon name="eye" />
        <div>
          <strong>{t("privacy.googleTitle")}</strong>
          <p>{t("privacy.googleText")}</p>
        </div>
      </li>
      <li>
        <Icon name="trash" />
        <div>
          <strong>{t("privacy.deleteTitle")}</strong>
          <p>{t("privacy.deleteText")}</p>
        </div>
      </li>
    </ul>
  );
}

export function useDeleteAll(onDone?: () => void) {
  const { t } = useI18n();
  return () => {
    if (!confirm(t("privacy.deleteConfirm"))) return;
    clearAll();
    onDone?.();
    // Fresh start: reload so every piece of state is re-initialised from defaults.
    location.reload();
  };
}

export function PrivacyBanner() {
  const { t } = useI18n();
  const { updateSettings } = useApp();
  return (
    <section class="privacy-banner" aria-labelledby="privacy-title">
      <div class="privacy-badge">
        <Icon name="shield" size={30} />
      </div>
      <div class="grow">
        <h2 id="privacy-title">{t("privacy.title")}</h2>
        <p class="lead">{t("privacy.lead")}</p>
        <Points />
      </div>
      <div class="privacy-actions">
        <Button variant="primary" icon="check" onClick={() => updateSettings({ privacyAck: true })}>
          {t("privacy.ok")}
        </Button>
      </div>
    </section>
  );
}

export function PrivacyPill() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" class="privacy-pill" onClick={() => setOpen(true)}>
        <Icon name="shield" size={16} />
        <span>{t("privacy.pill")}</span>
      </button>
      <PrivacyDialog open={open} onClose={() => setOpen(false)} />
    </>
  );
}

export function PrivacyDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const { list, custom } = useApp();
  const deleteAll = useDeleteAll(onClose);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={
        <span class="row">
          <Icon name="shield" /> {t("privacy.title")}
        </span>
      }
      footer={
        <>
          <Button variant="danger" icon="trash" onClick={deleteAll}>
            {t("privacy.deleteAll")}
          </Button>
          <span class="grow" />
          <Button variant="primary" onClick={onClose}>
            {t("privacy.ok")}
          </Button>
        </>
      }
    >
      <p class="lead">{t("privacy.lead")}</p>
      <Points />
      <p class="muted small">{t("privacy.storedNow", { addresses: list.addresses.length, sheets: custom.length })}</p>
    </Dialog>
  );
}

export function Footer() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [backup, setBackup] = useState(false);
  const deleteAll = useDeleteAll();
  return (
    <footer class="site-footer">
      <span class="row">
        <Icon name="shield" size={15} />
        {t("privacy.footer")}
      </span>
      <span class="row">
        <button type="button" class="link" onClick={() => setOpen(true)}>
          {t("privacy.more")}
        </button>
        <span aria-hidden="true">·</span>
        <button type="button" class="link" onClick={() => setBackup(true)}>
          {t("backup.title")}
        </button>
        <span aria-hidden="true">·</span>
        <button type="button" class="link danger" onClick={deleteAll}>
          {t("privacy.deleteAll")}
        </button>
        <span aria-hidden="true">·</span>
        <a href={siteUrl("privacy.html")}>{t("footer.privacyPolicy")}</a>
        <span aria-hidden="true">·</span>
        <a href={siteUrl("terms.html")}>{t("footer.terms")}</a>
        {!isLocalFile() && (
          <>
            <span aria-hidden="true">·</span>
            <a href={OFFLINE_FILE} download={OFFLINE_FILE} title={t("offline.downloadTitle")}>
              {t("offline.download")}
            </a>
          </>
        )}
        <span aria-hidden="true">·</span>
        <a href="https://github.com/jupe/address-labels" target="_blank" rel="noopener">
          {t("footer.source")}
        </a>
      </span>
      <PrivacyDialog open={open} onClose={() => setOpen(false)} />
      {backup && <BackupDialog onClose={() => setBackup(false)} />}
    </footer>
  );
}
