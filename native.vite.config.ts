import { libraryConfig } from "./shared.vite.config";

export default libraryConfig({
  exclude: ["src/lib/imagelightbox.jquery.ts"],
  fileName: "imagelightbox",
  statsFileName: "webpack-stats.native.json",
});
