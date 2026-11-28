import { defineConfig } from "cf/config";

export default defineConfig({
  accountId: "2fc7fa225afc4708101287fbd90dfe2c",
  worker: {
    name: "animalyoga",
    compatibilityDate: "2026-11-01",
    assets: {
      directory: "./dist",
      notFoundHandling: "single-page-application",
    },
  },
});
