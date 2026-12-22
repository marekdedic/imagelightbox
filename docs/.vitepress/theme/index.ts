import { inBrowser, type Theme } from "vitepress";
import DefaultTheme from "vitepress/theme";
import { h } from "vue";

import { Demo } from "./Demo";
import { keepPageInHistory } from "./keepPageInHistory";
import "./index.css";

const theme: Theme = {
  enhanceApp: ({ app, router }) => {
    app.component("Demo", Demo);
    if (inBrowser) {
      keepPageInHistory(router);
    }
  },
  extends: DefaultTheme,
  Layout: () =>
    h(DefaultTheme.Layout, null, {
      "home-hero-image": () => h(Demo, { name: "home", pictureCount: 4 }),
    }),
};

export default theme;
