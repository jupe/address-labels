import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import preact from "@preact/preset-vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const emptyStub = fileURLToPath(new URL("./src/stubs/empty.ts", import.meta.url));

/**
 * Writes dist/address-labels.html: the same single-file app, for people who
 * want to keep it and open it from disk without a network. Links to files
 * that only exist on the website (manifest, touch icon) are left out.
 */
function offlineCopy(): Plugin {
  return {
    name: "offline-copy",
    apply: "build",
    writeBundle(options, bundle) {
      const page = bundle["index.html"];
      if (!page || page.type !== "asset") return;
      const html = String(page.source)
        .replace(/\s*<link rel="manifest"[^>]*>/, "")
        .replace(/\s*<link rel="apple-touch-icon"[^>]*>/, "");
      writeFileSync(join(options.dir ?? "dist", "address-labels.html"), html);
    },
  };
}

// Everything (JS, CSS) is inlined into one dist/index.html so the app can be
// hosted on any static host (GitHub Pages) or even opened from disk.
export default defineConfig({
  base: "./",
  plugins: [preact(), viteSingleFile(), offlineCopy()],
  resolve: {
    alias: {
      html2canvas: emptyStub,
      dompurify: emptyStub,
      canvg: emptyStub,
    },
  },
  build: { target: "es2022" },
  test: { environment: "node" },
});
