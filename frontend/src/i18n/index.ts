/**
 * Langue de l'interface (FR / EN).
 *
 * Le code est écrit en français ; en anglais, chaque texte affiché passe par le dictionnaire `EN`
 * au moment du rendu (voir jsx-runtime.ts), sans toucher aux composants. Un texte absent du
 * dictionnaire (contenu des cours, messages des utilisateurs, noms) reste tel quel.
 */
import { useSyncExternalStore } from "react";
import { EN, EN_PATTERNS } from "./en";

export type Lang = "fr" | "en";

const STORAGE_KEY = "teachinenglish_lang";
const listeners = new Set<() => void>();

function readStored(): Lang {
  try {
    return localStorage.getItem(STORAGE_KEY) === "en" ? "en" : "fr";
  } catch {
    return "fr";
  }
}

let current: Lang = typeof window === "undefined" ? "fr" : readStored();
if (typeof document !== "undefined") document.documentElement.lang = current;

export function getLang(): Lang {
  return current;
}

export function setLang(lang: Lang) {
  if (lang === current) return;
  current = lang;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // Stockage indisponible (navigation privée) : la langue vaut pour la session seulement.
  }
  document.documentElement.lang = lang;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Langue courante ; le composant se met à jour quand elle change. */
export function useLang(): Lang {
  return useSyncExternalStore(subscribe, getLang, () => "fr");
}

/** Traduit un texte français dans la langue courante (espaces de début et de fin conservés). */
export function tr(text: string): string {
  if (current === "fr" || !text) return text;
  const key = text.trim();
  if (!key) return text;
  let translated = EN[key];
  if (translated === undefined) {
    for (const [pattern, template] of EN_PATTERNS) {
      if (pattern.test(key)) {
        translated = key.replace(pattern, template);
        break;
      }
    }
  }
  if (translated === undefined) return text;
  const start = text.length - text.trimStart().length;
  const end = text.trimEnd().length;
  return text.slice(0, start) + translated + text.slice(end);
}

/** Paramètre régional pour les dates et heures. */
export function locale(): string {
  return current === "en" ? "en-GB" : "fr-FR";
}
