/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE?: string;
  // "off" (default): no demo. "on": landing offers demo + sign in. "only": demo site, no backend.
  readonly VITE_DEMO?: "off" | "on" | "only";
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
