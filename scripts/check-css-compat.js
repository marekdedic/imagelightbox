import doiuse from "doiuse";
import { readFile } from "node:fs/promises";
import postcss from "postcss";

const FILE = "dist/imagelightbox.css";

/*
 * Declarations that trip a partial-support flag while falling outside what the
 * flag actually covers. Each predicate matches only the safe subset, so a value
 * the flag does cover is still reported.
 */
const SAFE = {
  /*
   * Only as `:focus:not(:focus-visible)`, which a browser without
   * :focus-visible drops, falling back to the plain :focus rule.
   */
  "css-focus-visible": ({ selector, type }) =>
    type === "rule" &&
    selector
      .split(",")
      .every((part) => /:focus:not\(:focus-visible\)$/u.test(part.trim())),
  /*
   * Notes 1 and 2 are the two-value `overflow` shorthand and the `clip` value.
   * Only single-value overflow declarations ship.
   */
  "css-overflow": ({ type, value }) =>
    type === "decl" &&
    !/\bclip\b/u.test(value) &&
    value.trim().split(/\s+/u).length === 1,
  /*
   * Note 3 is that old iOS supports only `auto` and `manipulation`. Desktop
   * Safari is flagged only because it has no touch input (note 5), whatever the
   * value.
   */
  "css-touch-action": ({ type, value }, { missing, partial }) =>
    type === "decl" &&
    (["auto", "manipulation"].includes(value.trim()) ||
      (partial === undefined && /^Safari \([^)]*\)$/u.test(missing ?? ""))),
  /*
   * Doiuse attributes touch-action to Pointer Events too, whose partial-support
   * notes (releasePointerCapture, the buttons value) concern the script API.
   */
  pointer: ({ prop, type }) => type === "decl" && prop === "touch-action",
  /*
   * A browser that doesn't know the media feature doesn't match it, and keeps
   * the animations, as it would without the query.
   */
  "prefers-reduced-motion": ({ name, params, type }) =>
    type === "atrule" &&
    name === "media" &&
    /^\(prefers-reduced-motion:\s*reduce\)$/u.test(params.trim()),
};

/**
 * @param {import("postcss").AtRule | import("postcss").Declaration | import("postcss").Rule} usage
 * @returns {string} the usage as written, without the body of a rule or an at-rule
 */
const describeUsage = (usage) => {
  switch (usage.type) {
    case "decl":
      return `${usage.prop}: ${usage.value}`;
    case "rule":
      return usage.selector;
    default:
      return `@${usage.name} ${usage.params}`;
  }
};

const problems = [];
const css = await readFile(FILE, "utf8");
await postcss([
  doiuse({
    onFeatureUsage: ({ feature, featureData, usage }) => {
      if (Object.hasOwn(SAFE, feature) && SAFE[feature](usage, featureData)) {
        return;
      }
      const what = describeUsage(usage);
      const { column, line } = usage.source.start;
      problems.push(
        `${FILE}:${line}:${column}  ${what}  (${feature}: ${featureData.missing || featureData.partial})`,
      );
    },
  }),
]).process(css, { from: FILE });

if (problems.length > 0) {
  for (const problem of problems) {
    console.error(problem);
  }
  process.exit(1);
}
console.log(`No unsupported features in ${FILE}.`);
