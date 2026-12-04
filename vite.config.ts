import { defineConfig } from "vitest/config";
import preact from "@preact/preset-vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// Everything (JS, CSS) is inlined into one dist/index.html so the app can be
// hosted on any static host (GitHub Pages) or even opened from disk.
export default defineConfig({
  base: "./",
  plugins: [preact(), viteSingleFile()],
  build: { target: "es2022" },
  test: { environment: "node" },
});
