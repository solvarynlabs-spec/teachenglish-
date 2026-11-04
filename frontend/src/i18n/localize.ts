import { getLang, tr } from "./index";

/** Attributs d'éléments HTML dont le texte est lu ou vu par l'utilisateur. */
const TEXT_ATTRIBUTES = ["placeholder", "title", "aria-label", "alt"] as const;

function translateChild(child: unknown): unknown {
  if (typeof child === "string") return tr(child);
  if (Array.isArray(child)) {
    let changed = false;
    const next = child.map((c) => {
      const t = typeof c === "string" ? tr(c) : c;
      if (t !== c) changed = true;
      return t;
    });
    return changed ? next : child;
  }
  return child;
}

/**
 * Traduit les enfants texte et les attributs textuels d'un élément JSX avant sa création.
 * En français (langue du code), les props sont renvoyées telles quelles, sans coût.
 */
export function localizeProps(type: unknown, props: unknown): unknown {
  if (getLang() === "fr" || !props || typeof props !== "object") return props;
  const source = props as Record<string, unknown>;
  let next: Record<string, unknown> | null = null;

  if ("children" in source) {
    const children = translateChild(source.children);
    if (children !== source.children) next = { ...source, children };
  }
  if (typeof type === "string") {
    for (const attr of TEXT_ATTRIBUTES) {
      const value = source[attr];
      if (typeof value === "string") {
        const t = tr(value);
        if (t !== value) {
          next = next ?? { ...source };
          next[attr] = t;
        }
      }
    }
  }
  return next ?? source;
}
