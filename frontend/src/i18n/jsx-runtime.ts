/**
 * Runtime JSX de l'application : celui de React, avec traduction des textes à la création des éléments.
 * Branché par `jsxImportSource: "tie-i18n"` (vite.config.ts, tsconfig.json).
 */
import { Fragment, jsx as reactJsx, jsxs as reactJsxs } from "react/jsx-runtime";
import type { ElementType, Key } from "react";
import { localizeProps } from "./localize";

export { Fragment };
export type { JSX } from "react/jsx-runtime";

export function jsx(type: ElementType, props: unknown, key?: Key) {
  return reactJsx(type, localizeProps(type, props), key);
}

export function jsxs(type: ElementType, props: unknown, key?: Key) {
  return reactJsxs(type, localizeProps(type, props), key);
}
