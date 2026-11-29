import { defineConfig } from "@playwright/test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const port = 4179;
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  timeout: 45_000,
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    browserName: "chromium",
    colorScheme: "light",
  },
  webServer: {
    command: `node apps/dashboard/server/index.mjs --port ${port}`,
    env: {
      REALITYCHECK_DATA: mkdtempSync(join(tmpdir(), "realitycheck-browser-")),
    },
    url: `http://127.0.0.1:${port}`,
  },
});
