import doiuse from "doiuse";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import postcss from "postcss";

const DIST = "dist";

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

/**
 * @param {string} dir
 * @returns {Promise<Array<string>>} every .css file below dir, recursively
 */
const cssFiles = async (dir) => {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        return cssFiles(path);
      }
      return entry.name.endsWith(".css") ? [path] : [];
    }),
  );
  return nested.flat();
};

// Fail closed: an empty file list makes doiuse report nothing, which reads as a pass.
const files = await cssFiles(DIST).catch(() => []);
if (files.length === 0) {
  console.error(`No CSS found under ${DIST}/ - run \`npm run build\` first.`);
  process.exit(1);
}

const problems = (
  await Promise.all(
    files.map(async (file) => {
      const found = [];
      const css = await readFile(file, "utf8");
      await postcss([
        doiuse({
          onFeatureUsage: ({ feature, featureData, usage }) => {
            if (
              Object.hasOwn(SAFE, feature) &&
              SAFE[feature](usage, featureData)
            ) {
              return;
            }
            const what = describeUsage(usage);
            const { column, line } = usage.source.start;
            found.push(
              `${file}:${line}:${column}  ${what}  (${feature}: ${featureData.missing || featureData.partial})`,
            );
          },
        }),
      ]).process(css, { from: file });
      return found;
    }),
  )
).flat();

if (problems.length > 0) {
  for (const problem of problems) {
    console.error(problem);
  }
  process.exit(1);
}
console.log(`No unsupported features in ${files.length} built CSS file(s).`);
