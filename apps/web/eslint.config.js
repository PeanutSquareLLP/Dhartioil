import { nextJsConfig } from "@repo/eslint-config/next-js";

/** @type {import("eslint").Linter.Config[]} */
export default [
  {
    ignores: ["public/themes/peanutsquare/**"],
  },
  ...nextJsConfig,
  {
    files: ["app/blog/**/*.tsx", "components/editor-shell/snippet-preview-modal.tsx"],
    rules: {
      "@next/next/no-img-element": "off",
    },
  },
];
