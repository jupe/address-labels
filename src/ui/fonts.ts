/** Label fonts in the browser: CSS stacks for the preview and the user's own font. */
import type { FontFamily } from "../core/plan";
import { base64ToBytes, type CustomFont } from "../core/pdf";

export const CUSTOM_FONT_CSS = "PostaddrUserFont";

/** CSS font stack that looks closest to each PDF font. */
export function fontStack(family: FontFamily, hasCustom: boolean): string {
  switch (family) {
    case "times":
      return '"Times New Roman", Times, "Liberation Serif", serif';
    case "courier":
      return '"Courier New", Courier, "Liberation Mono", monospace';
    case "custom":
      if (hasCustom) return `"${CUSTOM_FONT_CSS}", Helvetica, Arial, sans-serif`;
  }
  return 'Helvetica, Arial, "Liberation Sans", sans-serif';
}

let registered: FontFace | null = null;

/** Register (or remove) the user's font for the on-screen preview. */
export async function registerFontFace(font: CustomFont | null): Promise<void> {
  if (typeof document === "undefined" || !("fonts" in document)) return;
  if (registered) {
    document.fonts.delete(registered);
    registered = null;
  }
  if (!font) return;
  const bytes = base64ToBytes(font.data);
  const face = new FontFace(CUSTOM_FONT_CSS, bytes.buffer as ArrayBuffer);
  await face.load();
  document.fonts.add(face);
  registered = face;
}
