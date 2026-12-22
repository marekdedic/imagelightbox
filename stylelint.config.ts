/** @type {import('stylelint').Config} */
export default {
  extends: ["stylelint-config-standard", "stylelint-prettier/recommended"],
  overrides: [
    {
      files: ["docs/**/*.css"],
      rules: {
        // The classes of the VitePress theme
        "selector-class-pattern": null,
      },
    },
  ],
  rules: {
    "color-function-notation": "legacy",
    "media-feature-range-notation": "prefix",
    "selector-class-pattern": "ilb-.*",
    "selector-id-pattern": "ilb-.*",
  },
};
