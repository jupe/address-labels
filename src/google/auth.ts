/**
 * Google sign-in in the browser with Google Identity Services (token model).
 * The access token lives only in memory and expires after about an hour.
 */

export const SCOPE = "https://www.googleapis.com/auth/contacts.readonly";
const GIS_SRC = "https://accounts.google.com/gsi/client";

interface TokenResponse {
  access_token?: string;
  expires_in?: number | string;
  scope?: string;
  error?: string;
  error_description?: string;
}

interface TokenClient {
  requestAccessToken(overrides?: { prompt?: string }): void;
}

interface GoogleOAuth2 {
  initTokenClient(config: {
    client_id: string;
    scope: string;
    callback: (r: TokenResponse) => void;
    error_callback?: (e: { type: string; message?: string }) => void;
  }): TokenClient;
  revoke(token: string, done?: () => void): void;
  hasGrantedAllScopes(r: TokenResponse, ...scopes: string[]): boolean;
}

declare global {
  interface Window {
    google?: { accounts?: { oauth2?: GoogleOAuth2 } };
  }
}

export interface Token {
  accessToken: string;
  expiresAt: number;
}

let gisPromise: Promise<GoogleOAuth2> | null = null;

function loadGis(): Promise<GoogleOAuth2> {
  if (window.google?.accounts?.oauth2) return Promise.resolve(window.google.accounts.oauth2);
  gisPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = GIS_SRC;
    s.async = true;
    s.onload = () => (window.google?.accounts?.oauth2 ? resolve(window.google.accounts.oauth2) : reject(new Error("Google-kirjautumista ei voitu ladata.")));
    s.onerror = () => {
      gisPromise = null;
      reject(new Error("Google-kirjautumisen lataus epäonnistui (verkkoyhteys tai selaimen eston laajennus?)."));
    };
    document.head.appendChild(s);
  });
  return gisPromise;
}

export function isValidClientId(id: string): boolean {
  return /^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(id.trim());
}

/** Opens Google's consent popup and resolves with an access token. */
export async function signIn(clientId: string, interactive = true): Promise<Token> {
  if (!isValidClientId(clientId)) throw new Error("OAuth-asiakastunnus puuttuu tai on virheellinen (…apps.googleusercontent.com).");
  const oauth2 = await loadGis();
  return new Promise<Token>((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId.trim(),
      scope: SCOPE,
      callback: (r) => {
        if (r.error || !r.access_token) return reject(new Error(r.error_description || r.error || "Kirjautuminen epäonnistui."));
        if (!oauth2.hasGrantedAllScopes(r, SCOPE)) return reject(new Error("Yhteystietojen lukuoikeutta ei myönnetty."));
        resolve({ accessToken: r.access_token, expiresAt: Date.now() + (Number(r.expires_in) || 3600) * 1000 });
      },
      error_callback: (e) =>
        reject(new Error(e.type === "popup_closed" ? "Kirjautumisikkuna suljettiin." : e.type === "popup_failed_to_open" ? "Selain esti kirjautumisikkunan – salli ponnahdusikkunat." : e.message || e.type)),
    });
    client.requestAccessToken({ prompt: interactive ? "" : "none" });
  });
}

export async function signOut(token: Token | null): Promise<void> {
  if (!token) return;
  const oauth2 = await loadGis().catch(() => null);
  await new Promise<void>((resolve) => (oauth2 ? oauth2.revoke(token.accessToken, resolve) : resolve()));
}

export function isExpired(token: Token | null, marginMs = 60_000): boolean {
  return !token || Date.now() > token.expiresAt - marginMs;
}
