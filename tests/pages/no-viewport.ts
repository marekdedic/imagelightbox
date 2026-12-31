import { createGallery, links } from "./createGallery";

createGallery(links("quit"), {
  quitOnDocClick: false,
  quitOnEnd: false,
  quitOnImgClick: true,
});
