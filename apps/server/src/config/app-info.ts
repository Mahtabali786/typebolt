import { createRequire } from "node:module";

// Resolves to apps/server/package.json from both src/config and dist/config.
const pkg = createRequire(import.meta.url)("../../package.json") as { version: string };

export const APP_VERSION = pkg.version;
export const STARTED_AT = Date.now();
