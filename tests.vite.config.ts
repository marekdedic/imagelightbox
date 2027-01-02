import { defineConfig } from "vite";
import istanbulPlugin from "vite-plugin-istanbul";

import { css } from "./shared.vite.config.ts";

export default defineConfig({
  css,
  plugins: [istanbulPlugin({ include: "src/lib/**/*.ts" })],
  // The tests use the images of the docs
  publicDir: "../../docs/public",
  root: "tests/pages",
});
