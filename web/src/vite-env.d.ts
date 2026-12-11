/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Set only by the Playwright dev server (e2e/), see playwright.config.ts. */
  readonly VITE_E2E?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
