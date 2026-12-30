import { libraryConfig } from "./shared.vite.config";

export default libraryConfig({
  fileName: "imagelightbox.jquery",
  globals: { jquery: "jQuery" },
  statsFileName: "webpack-stats.jquery.json",
});
