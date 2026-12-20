/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_NAME?: string;
  readonly VITE_CATALOG_EXPECTED_COUNT?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
