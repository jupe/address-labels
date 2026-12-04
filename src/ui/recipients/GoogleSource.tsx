import { useMemo, useState } from "preact/hooks";
import { isExpired, isValidClientId, signIn, signOut, type Token } from "../../google/auth";
import { AuthExpiredError, fetchAddresses, listLabels, type ContactLabel, type FetchResult } from "../../google/contacts";
import { useI18n } from "../../i18n";
import { Icon } from "../icons";
import { Button, Field, focusOnce } from "../kit";
import { isLocalFile, ONLINE_URL } from "../offline";
import { errorText, useApp } from "../state";

const BUILD_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) ?? "";
const SETUP_URL = "https://github.com/jupe/address-labels#setting-up-the-google-connection";

export function GoogleSource(props: { onFetched: (r: FetchResult, labelNames: string[]) => void }) {
  return isLocalFile() ? <OfflineNotice /> : <GoogleConnect {...props} />;
}

/** Google sign-in cannot work from a file opened from disk. */
function OfflineNotice() {
  const { t } = useI18n();
  return (
    <div class="stack">
      <p class="callout info">
        <Icon name="contacts" size={16} />
        <span>
          <strong>{t("offline.googleTitle")}</strong> {t("offline.googleText")}
        </span>
      </p>
      <p>
        <a href={ONLINE_URL} target="_blank" rel="noopener">
          {t("offline.openOnline")} ↗
        </a>
      </p>
    </div>
  );
}

function GoogleConnect({ onFetched }: { onFetched: (r: FetchResult, labelNames: string[]) => void }) {
  const { t } = useI18n();
  const { settings, updateSettings, notify } = useApp();
  const clientId = settings.clientId || BUILD_CLIENT_ID;
  const [token, setToken] = useState<Token | null>(null);
  const [labels, setLabels] = useState<ContactLabel[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState(false);
  const [idDraft, setIdDraft] = useState(settings.clientId);
  const labelIds = settings.labelIds;
  const connected = !!token && !isExpired(token);

  async function withAuth<R>(fn: (accessToken: string) => Promise<R>): Promise<R> {
    let tk = token;
    if (isExpired(tk)) {
      tk = await signIn(clientId);
      setToken(tk);
    }
    try {
      return await fn(tk!.accessToken);
    } catch (e) {
      if (!(e instanceof AuthExpiredError)) throw e;
      setToken(null);
      const fresh = await signIn(clientId);
      setToken(fresh);
      return fn(fresh.accessToken);
    }
  }

  async function connect() {
    setBusy(t("google.connecting"));
    try {
      const ls = await withAuth((at) => listLabels(at));
      setLabels(ls);
      const valid = labelIds.filter((id) => ls.some((l) => l.id === id));
      if (valid.length !== labelIds.length) updateSettings({ labelIds: valid });
      if (!ls.length) notify("info", t("google.noLabels"));
    } catch (e) {
      notify("error", errorText(e, t));
    } finally {
      setBusy(null);
    }
  }

  async function fetchSelected() {
    setBusy(t("google.fetching"));
    try {
      const r = await withAuth((at) => fetchAddresses(at, labelIds));
      onFetched(
        r,
        labelIds.map((id) => labels?.find((l) => l.id === id)?.name ?? id),
      );
    } catch (e) {
      notify("error", errorText(e, t));
    } finally {
      setBusy(null);
    }
  }

  async function disconnect() {
    await signOut(token);
    setToken(null);
    setLabels(null);
    notify("info", t("google.disconnected"));
  }

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (labels ?? []).filter((l) => !q || l.name.toLowerCase().includes(q));
  }, [labels, query]);
  const toggle = (id: string) => updateSettings({ labelIds: labelIds.includes(id) ? labelIds.filter((x) => x !== id) : [...labelIds, id] });
  const people = labels?.filter((l) => labelIds.includes(l.id)).reduce((n, l) => n + l.count, 0) ?? 0;

  if (!clientId || editingId) {
    const valid = idDraft === "" || isValidClientId(idDraft);
    return (
      <div class="stack">
        <p class="muted">
          {t("google.setupIntro")}{" "}
          <a href={SETUP_URL} target="_blank" rel="noopener">
            {t("google.setupLink")} ↗
          </a>
        </p>
        <Field
          label={t("google.clientIdLabel")}
          hint={!valid ? <span class="error">{t("google.clientIdInvalid")}</span> : BUILD_CLIENT_ID ? t("google.useBuiltin") : undefined}
        >
          <input
            type="text"
            spellcheck={false}
            placeholder="123456789-abc….apps.googleusercontent.com"
            value={idDraft}
            aria-invalid={!valid}
            ref={editingId ? focusOnce : undefined}
            onInput={(e) => setIdDraft((e.target as HTMLInputElement).value.trim())}
          />
        </Field>
        <div class="row">
          <Button
            variant="primary"
            icon="check"
            disabled={!valid || (!idDraft && !BUILD_CLIENT_ID)}
            onClick={() => {
              updateSettings({ clientId: idDraft });
              setEditingId(false);
              setToken(null);
              setLabels(null);
            }}
          >
            {t("common.save")}
          </Button>
          {clientId && (
            <Button variant="ghost" onClick={() => setEditingId(false)}>
              {t("common.cancel")}
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div class="stack">
      <div class="row between">
        <span class={`status ${connected ? "on" : ""}`}>
          <span class="dot" />
          {connected ? t("google.connected") : t("google.notConnected")}
        </span>
        {connected ? (
          <Button variant="ghost" size="sm" icon="logout" onClick={disconnect}>
            {t("google.disconnect")}
          </Button>
        ) : (
          <Button variant="ghost" size="sm" icon="key" onClick={() => setEditingId(true)}>
            {t("google.settings")}
          </Button>
        )}
      </div>

      {!labels ? (
        <>
          <Button variant="primary" size="lg" icon="contacts" class="wide" disabled={!!busy} onClick={connect}>
            {busy ?? t("google.signIn")}
          </Button>
          <p class="hint center">
            <Icon name="lock" size={13} /> {t("google.readonly")}
          </p>
        </>
      ) : (
        <>
          {labels.length > 8 && (
            <div class="search-box">
              <Icon name="search" size={16} />
              <input
                type="search"
                placeholder={t("google.searchLabels")}
                value={query}
                onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
              />
            </div>
          )}
          <ul class="chip-list" aria-label={t("google.chooseLabel")}>
            {visible.map((l) => (
              <li key={l.id}>
                <label class={`chip ${labelIds.includes(l.id) ? "on" : ""}`}>
                  <input type="checkbox" checked={labelIds.includes(l.id)} onChange={() => toggle(l.id)} />
                  <span>{l.name}</span>
                  <span class="count">{l.count}</span>
                </label>
              </li>
            ))}
            {!visible.length && <li class="muted">{t("list.noMatches")}</li>}
          </ul>
          <div class="row">
            <Button variant="primary" icon="download" class="grow" disabled={!labelIds.length || !!busy} onClick={fetchSelected}>
              {busy ?? (labelIds.length ? t("google.fetch", { n: people }) : t("google.chooseLabel"))}
            </Button>
            <Button
              variant="ghost"
              icon="refresh"
              disabled={!!busy}
              onClick={connect}
              title={t("google.refresh")}
              aria-label={t("google.refresh")}
            />
          </div>
        </>
      )}
    </div>
  );
}
