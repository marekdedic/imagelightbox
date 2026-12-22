import browserslist from "browserslist";
import { browserslistToTargets } from "lightningcss";
import { defineConfig } from "vite";
import istanbulPlugin from "vite-plugin-istanbul";

export default defineConfig({
  css: {
    lightningcss: { targets: browserslistToTargets(browserslist()) },
    transformer: "lightningcss",
  },
  plugins: [istanbulPlugin({ include: "src/lib/**/*.ts" })],
  // The tests use the images of the docs
  publicDir: "../docs/public",
  root: "src",
});
