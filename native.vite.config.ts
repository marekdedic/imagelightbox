import { libraryConfig } from "./shared.vite.config.ts";

export default libraryConfig({
  exclude: ["src/lib/imagelightbox.jquery.ts"],
  fileName: "imagelightbox",
  statsFileName: "webpack-stats.native.json",
});
