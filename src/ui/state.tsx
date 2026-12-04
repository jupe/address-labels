/** App-wide state shared through context (persisted to localStorage). */
import { createContext } from "preact";
import { useContext } from "preact/hooks";
import type { Layout } from "../core/layout";
import type { CustomFont } from "../core/pdf";
import type { SavedList, Settings } from "../core/storage";
import { AppError } from "../core/errors";
import type { T } from "../i18n";

export type NoticeKind = "ok" | "error" | "info";
export interface Notice {
  kind: NoticeKind;
  text: string;
  id: number;
}

export interface AppState {
  settings: Settings;
  updateSettings: (patch: Partial<Settings>) => void;
  list: SavedList;
  setList: (l: SavedList) => void;
  custom: Layout[];
  setCustom: (l: Layout[]) => void;
  layouts: Layout[];
  customFont: CustomFont | null;
  setCustomFont: (f: CustomFont | null) => boolean;
  notify: (kind: NoticeKind, text: string) => void;
}

export const AppContext = createContext<AppState>(null!);
export const useApp = () => useContext(AppContext);

/** Localized message for any thrown error. */
export function errorText(e: unknown, t: T): string {
  if (e instanceof AppError) {
    const text = t(`err.${e.code}` as Parameters<T>[0]);
    return e.detail && (e.code === "api.failed" || e.code === "auth.failed") ? `${text} (${e.detail})` : text;
  }
  return t("err.unknown");
}
