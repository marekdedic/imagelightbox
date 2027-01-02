import { libraryConfig } from "./shared.vite.config.ts";

export default libraryConfig({
  fileName: "imagelightbox.jquery",
  globals: { jquery: "jQuery" },
  statsFileName: "webpack-stats.jquery.json",
});
