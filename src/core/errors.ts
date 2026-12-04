/** Errors carrying a translation key instead of a message, so the UI can localize them. */
export type ErrorCode =
  | "auth.invalidClientId"
  | "auth.loadFailed"
  | "auth.popupClosed"
  | "auth.popupBlocked"
  | "auth.scopeDenied"
  | "auth.failed"
  | "auth.expired"
  | "api.disabled"
  | "api.failed"
  | "import.unsupported"
  | "import.legacyXls"
  | "import.unreadable"
  | "import.empty"
  | "print.failed"
  | "backup.invalid";

export class AppError extends Error {
  constructor(
    public code: ErrorCode,
    public detail = "",
  ) {
    super(detail ? `${code}: ${detail}` : code);
  }
}
