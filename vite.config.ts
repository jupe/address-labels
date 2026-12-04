import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import preact from "@preact/preset-vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const emptyStub = fileURLToPath(new URL("./src/stubs/empty.ts", import.meta.url));

// Everything (JS, CSS) is inlined into one dist/index.html so the app can be
// hosted on any static host (GitHub Pages) or even opened from disk.
export default defineConfig({
  base: "./",
  plugins: [preact(), viteSingleFile()],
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
