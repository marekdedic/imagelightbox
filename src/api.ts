import { createGallery, links } from "./createGallery";

const onClick = (className: string, handler: () => void): void => {
  document
    .getElementsByClassName(className)
    .item(0)
    ?.addEventListener("click", handler);
};

createGallery(links("basic"));

// A gallery whose selector matches nothing must not blow up
createGallery(links("no-such-gallery"));

const programmaticGallery = createGallery(links("programmatic"));
onClick("programmatic_open", () => {
  programmaticGallery.open();
});
onClick("programmatic_open_third", () => {
  programmaticGallery.open(links("programmatic")[2]);
});
onClick("programmatic_open_foreign", () => {
  // An image that belongs to a different gallery must be rejected
  programmaticGallery.open(links("basic")[0]);
});
onClick("programmatic_previous", () => {
  programmaticGallery.previous();
});
onClick("programmatic_next", () => {
  programmaticGallery.next();
});
onClick("programmatic_close", () => {
  programmaticGallery.close();
});

const triggeredGallery = createGallery(links("trigger"));
onClick("trigger_lightbox", () => {
  triggeredGallery.open();
});

const appendLink = (set: string, image: number, alt: string): void => {
  const list = document.querySelector(`[data-testid="${set}"]`);
  const item = document.createElement("li");
  list?.appendChild(item);

  const anchor = document.createElement("a");
  anchor.dataset["imagelightbox"] = set;
  anchor.dataset["testid"] =
    `${set}-${(list?.children.length ?? 0).toString()}`;
  anchor.href = `images/demo${image.toString()}.jpg`;
  item.appendChild(anchor);

  const thumbnail = document.createElement("img");
  thumbnail.src = `images/thumb${image.toString()}.jpg`;
  thumbnail.alt = alt;
  anchor.appendChild(thumbnail);
};

// Both are given their existing links again along with the new one
const dynamicGallery = createGallery(links("dynamic"));
onClick("add_image", () => {
  appendLink("dynamic", 4, "A surfer wading into the sea");
  dynamicGallery.addImages(links("dynamic"));
});

const dynamicNavigationGallery = createGallery(links("dynamic-navigation"), {
  navigation: true,
});
onClick("add_image_navigation", () => {
  appendLink(
    "dynamic-navigation",
    3,
    "A path through dry grass under a cloudy sky",
  );
  dynamicNavigationGallery.addImages(links("dynamic-navigation"));
});

const repeatedLinks = Array.from(links("repeated"));
const repeatedGallery = createGallery(
  [repeatedLinks[0], repeatedLinks[0], repeatedLinks[1]],
  { navigation: true },
);
onClick("add_image_repeated", () => {
  repeatedGallery.addImages([repeatedLinks[2], repeatedLinks[2]]);
});

createGallery(links("events"));

/* eslint-disable no-console -- The tests read the events from the console */
document.addEventListener("ilb:start", (e) => {
  console.log("ilb:start");
  console.log(e.target);
});
document.addEventListener("ilb:quit", () => {
  console.log("ilb:quit");
});
document.addEventListener("ilb:loaded", () => {
  console.log("ilb:loaded");
});
document.addEventListener("ilb:previous", (e) => {
  console.log("ilb:previous");
  console.log(e.target);
});
document.addEventListener("ilb:next", (e) => {
  console.log("ilb:next");
  console.log(e.target);
});
document.addEventListener("ilb:error", (e) => {
  console.log("ilb:error");
  console.log(e.detail);
});
/* eslint-enable no-console */

// Each link names the gallery call its listener makes when it is opened or navigated to
const reentrantGalleries = {
  reentrant: createGallery(links("reentrant")),
  "reentrant-history": createGallery(links("reentrant-history"), {
    history: true,
  }),
};
for (const [type, key] of [
  ["ilb:start", "onStart"],
  ["ilb:next", "onNext"],
  ["ilb:previous", "onPrevious"],
] as const) {
  document.addEventListener(type, (e) => {
    if (!(e.target instanceof HTMLAnchorElement)) {
      return;
    }
    const set = e.target.dataset["imagelightbox"];
    const call = e.target.dataset[key];
    if (
      (set === "reentrant" || set === "reentrant-history") &&
      (call === "close" || call === "next" || call === "previous")
    ) {
      reentrantGalleries[set][call]();
    }
  });
}

let destroyedGallery = createGallery(links("destroyed"), { history: true });
onClick("destroyed_open", () => {
  destroyedGallery.open();
});
onClick("destroyed_next", () => {
  destroyedGallery.next();
});
onClick("destroyed_close", () => {
  destroyedGallery.close();
});
onClick("destroyed_add", () => {
  destroyedGallery.addImages(links("destroyed"));
});
onClick("destroyed_destroy", () => {
  destroyedGallery.destroy();
});
onClick("destroyed_close_destroy", () => {
  destroyedGallery.close();
  destroyedGallery.destroy();
});
// As a framework rendering the links anew does, here in the reverse order
onClick("destroyed_replace", () => {
  destroyedGallery.destroy();
  const list = document.querySelector('[data-testid="destroyed"]');
  list?.replaceChildren(
    ...Array.from(list.children, (item) => item.cloneNode(true)).reverse(),
  );
  destroyedGallery = createGallery(links("destroyed"), { history: true });
});
onClick("destroyed_other_destroy", () => {
  reentrantGalleries["reentrant-history"].destroy();
});

const sharedLinksGallery = createGallery(links("destroyed-shared"));
createGallery(links("destroyed-shared"));
onClick("destroyed_shared_destroy", () => {
  sharedLinksGallery.destroy();
});

const noHrefGalleries = [
  createGallery(links("destroyed-no-href")),
  createGallery(links("destroyed-no-href")),
];
onClick("destroyed_no_href_destroy", () => {
  noHrefGalleries.pop()?.destroy();
});
