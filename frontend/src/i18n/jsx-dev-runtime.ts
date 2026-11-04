/** Variante développement du runtime JSX (voir jsx-runtime.ts). */
import { Fragment, jsxDEV as reactJsxDEV } from "react/jsx-dev-runtime";
import type { ElementType, Key } from "react";
import { localizeProps } from "./localize";

export { Fragment };
export type { JSX } from "react/jsx-dev-runtime";

export function jsxDEV(type: ElementType, props: unknown, key: Key | undefined, isStatic: boolean, source?: unknown, self?: unknown) {
  return reactJsxDEV(type, localizeProps(type, props), key, isStatic, source as never, self);
}
