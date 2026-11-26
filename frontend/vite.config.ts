import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// Single-file build: all JS/CSS inlined into one index.html. The same bundle powers the live
// app (calls the API) and the downloaded export (boots from window.__BEACON_DATA__).
export default defineConfig({
  plugins: [react(), tailwind(), viteSingleFile()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    // Inline everything; no separate asset requests so the export works offline.
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
  },
  server: {
    port: 5173,
    proxy: {
      "/api": "http://127.0.0.1:4317",
    },
  },
});
