/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Server address for REST and Socket.IO, e.g. http://localhost:8000. */
  readonly VITE_WEBSOCKETS_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
