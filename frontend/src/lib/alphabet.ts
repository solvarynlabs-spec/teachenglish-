/** Tri et regroupement alphabétiques (A → Z), sans tenir compte des majuscules ni des accents. */

const COLLATOR = new Intl.Collator("en", { sensitivity: "base", numeric: true, ignorePunctuation: true });

/** Lettre de rangement : « Évaluation » → « E », « 3D model » → « # ». */
export function initialOf(value: string): string {
  const letter = value
    .trim()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/^[^\p{L}\p{N}]+/u, "")
    .charAt(0)
    .toUpperCase();
  return /[A-Z]/.test(letter) ? letter : "#";
}

export function sortAlphabetically<T>(items: T[], key: (item: T) => string): T[] {
  return [...items].sort((a, b) => COLLATOR.compare(key(a).trim(), key(b).trim()));
}

/** Éléments triés puis regroupés par lettre : [{ letter: "A", items: [...] }, …], « # » en dernier. */
export function groupAlphabetically<T>(items: T[], key: (item: T) => string): { letter: string; items: T[] }[] {
  const groups = new Map<string, T[]>();
  for (const item of sortAlphabetically(items, key)) {
    const letter = initialOf(key(item));
    groups.set(letter, [...(groups.get(letter) ?? []), item]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a === "#" ? 1 : b === "#" ? -1 : a.localeCompare(b)))
    .map(([letter, list]) => ({ letter, items: list }));
}

export const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
