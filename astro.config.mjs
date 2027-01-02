// @ts-check
import design from "@arashnrim/design";
import { defineConfig } from "astro/config";
import { loadEnv } from "vite";

const { VERCEL_BYPASS_TOKEN } = loadEnv(
  process.env.NODE_ENV || "",
  process.cwd(),
  "",
);

import vercel from "@astrojs/vercel";

export default defineConfig({
  site: "https://guestbook.arash.codes",
  compressHTML: true,
  integrations: [design()],
  adapter: vercel({
    isr: {
      expiration: 60 * 60,
      bypassToken: VERCEL_BYPASS_TOKEN,
      exclude: ["/send"],
    },
  }),
});
