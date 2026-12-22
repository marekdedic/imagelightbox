import { defineConfig } from "vitepress";

export default defineConfig({
  base: "/imagelightbox/",
  description: "A responsive and touch-friendly image lightbox",
  lastUpdated: true,
  themeConfig: {
    editLink: {
      pattern:
        "https://github.com/marekdedic/imagelightbox/edit/master/docs/:path",
      text: "Edit this page on GitHub",
    },
    nav: [
      { link: "/guide/getting-started", text: "Guide" },
      { link: "/reference/options", text: "Reference" },
    ],
    search: {
      provider: "local",
    },
    sidebar: [
      {
        items: [
          { link: "/guide/getting-started", text: "Getting started" },
          { link: "/guide/controls", text: "Controls & closing" },
          { link: "/guide/captions", text: "Captions & descriptions" },
          { link: "/guide/responsive-images", text: "Responsive images" },
          { link: "/guide/video", text: "Video" },
          { link: "/guide/multiple-galleries", text: "Multiple galleries" },
          { link: "/guide/history", text: "History & permalinks" },
          { link: "/guide/scripting", text: "Control from JavaScript" },
          { link: "/guide/events", text: "Events" },
          { link: "/guide/jquery", text: "jQuery" },
        ],
        text: "Guide",
      },
      {
        items: [
          { link: "/reference/options", text: "Options" },
          { link: "/reference/api", text: "API" },
          { link: "/reference/attributes", text: "HTML attributes" },
        ],
        text: "Reference",
      },
    ],
    socialLinks: [
      {
        icon: "github",
        link: "https://github.com/marekdedic/imagelightbox",
      },
      { icon: "npm", link: "https://www.npmjs.com/package/imagelightbox" },
    ],
  },
  title: "Imagelightbox",
});
