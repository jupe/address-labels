import { useMemo, useState } from "preact/hooks";
import { isExpired, isValidClientId, signIn, signOut, type Token } from "../google/auth";
import { AuthExpiredError, fetchAddresses, listLabels, type ContactLabel, type FetchResult } from "../google/contacts";

const BUILD_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) ?? "";

interface Props {
  clientId: string;
  onClientId: (id: string) => void;
  labelIds: string[];
  onLabelIds: (ids: string[]) => void;
  onFetched: (r: FetchResult, labelNames: string[]) => void;
  notify: (kind: "ok" | "error" | "info", text: string) => void;
}

export function GooglePanel({ clientId, onClientId, labelIds, onLabelIds, onFetched, notify }: Props) {
  const effectiveId = clientId || BUILD_CLIENT_ID;
  const [token, setToken] = useState<Token | null>(null);
  const [labels, setLabels] = useState<ContactLabel[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState(!effectiveId);
  const [idDraft, setIdDraft] = useState(clientId);

  const connected = token && !isExpired(token);

  async function withAuth<T>(fn: (t: string) => Promise<T>): Promise<T> {
    let t = token;
    if (isExpired(t)) {
      t = await signIn(effectiveId);
      setToken(t);
    }
    try {
      return await fn(t!.accessToken);
    } catch (e) {
      if (e instanceof AuthExpiredError) {
        setToken(null);
        const fresh = await signIn(effectiveId);
        setToken(fresh);
        return fn(fresh.accessToken);
      }
      throw e;
    }
  }

  async function connect() {
    setBusy("Yhdistetään Googleen…");
    try {
      const ls = await withAuth((t) => listLabels(t));
      setLabels(ls);
      // Forget remembered labels that no longer exist.
      const valid = labelIds.filter((id) => ls.some((l) => l.id === id));
      if (valid.length !== labelIds.length) onLabelIds(valid);
      if (!ls.length) notify("info", "Google-tililtä ei löytynyt yhtään yhteystietojen tunnistetta.");
    } catch (e) {
      notify("error", (e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function fetchSelected() {
    if (!labelIds.length) return;
    setBusy("Haetaan osoitteita…");
    try {
      const r = await withAuth((t) => fetchAddresses(t, labelIds));
      const names = labelIds.map((id) => labels?.find((l) => l.id === id)?.name ?? id);
      onFetched(r, names);
    } catch (e) {
      notify("error", (e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function disconnect() {
    await signOut(token);
    setToken(null);
    setLabels(null);
    notify("info", "Google-yhteys katkaistu.");
  }

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (labels ?? []).filter((l) => !q || l.name.toLowerCase().includes(q));
  }, [labels, query]);

  const toggle = (id: string) => onLabelIds(labelIds.includes(id) ? labelIds.filter((x) => x !== id) : [...labelIds, id]);
  const selectedCount = labels?.filter((l) => labelIds.includes(l.id)).reduce((n, l) => n + l.count, 0) ?? 0;

  if (editingId || !effectiveId) {
    return (
      <div class="google-setup">
        <p>
          Google-yhteyttä varten tarvitaan oma <strong>OAuth-asiakastunnus</strong> (Client ID, tyyppi “Web application”). Ohjeet ovat
          sovelluksen <a href="https://github.com/jupe/postaddrprinter#setting-up-the-google-connection" target="_blank" rel="noopener">README:ssä</a>.
          Tunnus tallentuu vain tähän selaimeen.
        </p>
        <div class="row">
          <input
            class="grow"
            type="text"
            placeholder="123456789-abc….apps.googleusercontent.com"
            value={idDraft}
            onInput={(e) => setIdDraft((e.target as HTMLInputElement).value.trim())}
          />
          <button
            class="btn primary"
            disabled={!isValidClientId(idDraft) && idDraft !== ""}
            onClick={() => {
              onClientId(idDraft);
              setEditingId(false);
              setToken(null);
              setLabels(null);
            }}
          >
            Tallenna
          </button>
          {effectiveId && (
            <button class="btn ghost" onClick={() => setEditingId(false)}>
              Peruuta
            </button>
          )}
        </div>
        {idDraft && !isValidClientId(idDraft) && <p class="hint error">Tunnus on muotoa 123…-xyz.apps.googleusercontent.com</p>}
        {BUILD_CLIENT_ID && !idDraft && <p class="hint">Tyhjä kenttä = käytä sovellukseen valmiiksi asetettua tunnusta.</p>}
      </div>
    );
  }

  return (
    <div class="google">
      <div class="row between">
        <div class="status">
          <span class={`dot ${connected ? "on" : ""}`} />
          {connected ? "Yhdistetty Google-yhteystietoihin" : "Ei yhdistetty"}
        </div>
        <div class="row">
          {connected ? (
            <button class="btn ghost small" onClick={disconnect}>
              Katkaise yhteys
            </button>
          ) : (
            <button class="btn ghost small" onClick={() => setEditingId(true)} title="Vaihda OAuth-asiakastunnus">
              Asetukset
            </button>
          )}
        </div>
      </div>

      {!labels ? (
        <button class="btn primary wide" disabled={!!busy} onClick={connect}>
          {busy ?? (connected ? "Hae tunnisteet" : "Kirjaudu Googleen ja hae tunnisteet")}
        </button>
      ) : (
        <>
          {labels.length > 8 && (
            <input class="search" type="search" placeholder="Hae tunnistetta…" value={query} onInput={(e) => setQuery((e.target as HTMLInputElement).value)} />
          )}
          <ul class="label-list" role="listbox" aria-multiselectable="true">
            {visible.map((l) => (
              <li key={l.id}>
                <label class={labelIds.includes(l.id) ? "checked" : ""}>
                  <input type="checkbox" checked={labelIds.includes(l.id)} onChange={() => toggle(l.id)} />
                  <span class="grow">{l.name}</span>
                  <span class="count">{l.count}</span>
                </label>
              </li>
            ))}
            {!visible.length && <li class="muted">Ei osumia.</li>}
          </ul>
          <div class="row">
            <button class="btn primary grow" disabled={!labelIds.length || !!busy} onClick={fetchSelected}>
              {busy ?? (labelIds.length ? `Hae osoitteet (${labelIds.length} tunniste${labelIds.length > 1 ? "ttä" : ""}, ~${selectedCount} henkilöä)` : "Valitse tunniste")}
            </button>
            <button class="btn ghost" disabled={!!busy} onClick={connect} title="Päivitä tunnisteet Googlesta">
              ↻
            </button>
          </div>
        </>
      )}
    </div>
  );
}
