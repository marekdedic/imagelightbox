import { withBase } from "vitepress";
import {
  defineComponent,
  h,
  nextTick,
  onBeforeUnmount,
  onMounted,
  type PropType,
  ref,
  shallowRef,
  type SlotsType,
  type VNode,
} from "vue";

import type { ILBOptions, ImageLightbox } from "../../../src/lib/imagelightbox";

interface LoggedEvent {
  id: number;
  text: string;
}

const pictures = [
  "The sun setting behind a tree",
  "Three elephants walking down a dirt road",
  "A path through dry grass under a cloudy sky",
  "A surfer wading into the sea",
];

const eventTypes = [
  "ilb:start",
  "ilb:loaded",
  "ilb:next",
  "ilb:previous",
  "ilb:error",
  "ilb:quit",
];

const loggedEvents = 8;

function image(name: string): string {
  return withBase(`/images/${name}.jpg`);
}

// The attributes that point the link of a picture to what it opens
function source(number: number, responsive: boolean): Record<string, string> {
  const name = `demo${number.toString()}`;
  return responsive
    ? {
        "data-ilb2-sizes": "80vw",
        "data-ilb2-srcset": `${image(`${name}-small`)} 600w, ${image(name)} 1200w`,
      }
    : { href: image(name) };
}

function videoLink(set: string): VNode {
  return h(
    "a",
    {
      "data-ilb2-video": JSON.stringify({
        controls: "controls",
        sources: [{ src: withBase("/images/video.m4v"), type: "video/mp4" }],
      }),
      "data-imagelightbox": set,
      key: "video",
    },
    h("img", { alt: "A lake at sunset", src: image("video-thumb") }),
  );
}

/**
 * A live gallery. The slot is for controls, which get the gallery and a
 * function that adds another picture to it.
 */
export const Demo = defineComponent({
  props: {
    // Added to the links, in their order
    attributes: {
      default: () => [],
      type: Array as PropType<Array<Record<string, string>>>,
    },
    // Whether to list the events of the gallery under it
    events: Boolean,
    name: { required: true, type: String },
    options: {
      default: () => ({}),
      type: Object as PropType<Partial<ILBOptions>>,
    },
    pictureCount: { default: 3, type: Number },
    responsive: Boolean,
    video: Boolean,
  },
  setup: (props, { slots }) => {
    const root = ref<HTMLElement>();
    const gallery = shallowRef<ImageLightbox>();
    const count = ref(props.pictureCount);
    const log = ref<Array<LoggedEvent>>([]);
    let unmounted = false;
    let eventCount = 0;

    const links = (): Array<HTMLAnchorElement> =>
      Array.from(root.value?.querySelectorAll("a") ?? []);

    const add = async (): Promise<void> => {
      count.value++;
      await nextTick();
      gallery.value?.addImages(links());
    };

    const logEvent = (e: Event): void => {
      const description =
        e.target instanceof HTMLAnchorElement
          ? ` – ${e.target.querySelector("img")?.alt ?? ""}`
          : "";
      eventCount++;
      log.value = [
        { id: eventCount, text: `${e.type}${description}` },
        ...log.value,
      ].slice(0, loggedEvents);
    };

    onMounted(async () => {
      if (props.events) {
        for (const type of eventTypes) {
          document.addEventListener(type, logEvent);
        }
      }
      // The library needs the DOM as soon as it is imported, so it can't be while the page is prerendered
      const library = await import("../../../src/lib/imagelightbox");
      if (!unmounted) {
        gallery.value = new library.ImageLightbox(links(), props.options);
      }
    });

    onBeforeUnmount(() => {
      unmounted = true;
      gallery.value?.destroy();
      for (const type of eventTypes) {
        document.removeEventListener(type, logEvent);
      }
    });

    const pictureLink = (index: number): VNode => {
      const number = (index % pictures.length) + 1;
      return h(
        "a",
        {
          ...source(number, props.responsive),
          "data-imagelightbox": props.name,
          key: index,
          ...props.attributes[index],
        },
        h("img", {
          alt: pictures[number - 1],
          src: image(`thumb${number.toString()}`),
        }),
      );
    };

    return (): VNode =>
      h("div", { class: "ilb-demo" }, [
        h("div", { class: "ilb-demo-links", ref: root }, [
          ...Array.from({ length: count.value }, (_, index) =>
            pictureLink(index),
          ),
          ...(props.video ? [videoLink(props.name)] : []),
        ]),
        slots.default && gallery.value
          ? h(
              "div",
              { class: "ilb-demo-controls" },
              slots.default({ add, gallery: gallery.value }),
            )
          : null,
        props.events
          ? h(
              "ol",
              { "aria-label": "Events", class: "ilb-demo-events" },
              log.value.length === 0
                ? h("li", "Open an image to see its events")
                : log.value.map(({ id, text }) => h("li", { key: id }, text)),
            )
          : null,
      ]);
  },
  slots: Object as SlotsType<{
    default?: { add(): Promise<void>; gallery: ImageLightbox };
  }>,
});
