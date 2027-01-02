import browserslist from "browserslist";
import { browserslistToTargets } from "lightningcss";
import { resolve } from "path";
import webpackStats from "rollup-plugin-webpack-stats";
import dts from "unplugin-dts/vite";
import { type CSSOptions, defineConfig, type UserConfig } from "vite";

export const css: CSSOptions = {
  lightningcss: { targets: browserslistToTargets(browserslist()) },
  transformer: "lightningcss",
};

interface LibraryOptions {
  // The source files left out of the type declarations
  exclude?: Array<string>;
  // The name of the entry point in src/lib, and of what is built from it
  fileName: string;
  // The packages left out of the bundle, with the global variables the UMD build takes them from
  globals?: Record<string, string>;
  statsFileName: string;
}

export function libraryConfig({
  exclude = [],
  fileName,
  globals = {},
  statsFileName,
}: LibraryOptions): UserConfig {
  return defineConfig({
    build: {
      lib: {
        entry: resolve(import.meta.dirname, `src/lib/${fileName}.ts`),
        fileName,
        name: "imagelightbox",
      },
      outDir: "../dist",
      rolldownOptions: {
        external: Object.keys(globals),
        output: {
          assetFileNames: "imagelightbox.[ext]",
          globals,
          // Vite leaves the ESM build unminified for bundlers, but it is also loaded straight from CDNs
          minify: true,
        },
      },
      sourcemap: true,
      target: "es2017",
    },
    css,
    plugins: [
      dts({
        bundleTypes: true,
        entryRoot: "src/lib",
        exclude,
        include: ["src/lib/**/*.ts"],
        outDirs: "dist",
        root: import.meta.dirname,
      }),
      webpackStats({ fileName: statsFileName }),
    ],
    publicDir: false,
    root: "src",
  });
}
