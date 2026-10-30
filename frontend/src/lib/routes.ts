import type { IconName } from "../components/Icon";

/** Métadonnées des routes : titres d'onglet, menu latéral groupé, fil d'Ariane, palette de commandes. */

export type NavItem = { to: string; label: string; icon: IconName; keywords?: string };
export type NavGroup = { id: string; label: string; items: NavItem[] };

export const NAV_GROUPS: NavGroup[] = [
  {
    id: "learn",
    label: "Apprendre",
    items: [
      { to: "/tableau-de-bord", label: "Tableau de bord", icon: "dashboard", keywords: "accueil dashboard" },
      { to: "/cours", label: "Mes cours", icon: "bookText", keywords: "leçons modules" },
      { to: "/test-de-niveau", label: "Test de niveau", icon: "target", keywords: "diagnostic cecrl placement" },
      { to: "/bibliotheque", label: "Bibliothèque terminologique", icon: "library", keywords: "glossaire termes" },
      { to: "/certifications", label: "Mes certifications", icon: "award", keywords: "examen certificat" },
    ],
  },
  {
    id: "ai",
    label: "Assistants IA",
    items: [{ to: "/outils-ia", label: "Outils IA", icon: "sparkle", keywords: "agents coach speaking quiz" }],
  },
  {
    id: "campus",
    label: "Campus",
    items: [
      { to: "/messagerie", label: "Messagerie", icon: "mail", keywords: "messages" },
      { to: "/calendrier", label: "Calendrier", icon: "calendar", keywords: "échéances agenda" },
      { to: "/mon-universite", label: "Mon université", icon: "building", keywords: "établissement organisation" },
    ],
  },
];

/** Entrées de bas de menu (compte). */
export const ACCOUNT_ITEMS: NavItem[] = [
  { to: "/parametres", label: "Paramètres", icon: "settings", keywords: "compte profil données" },
];

/** Liste à plat (compatibilité avec l'ancien export NAV_ITEMS). */
export const NAV_ITEMS: NavItem[] = [...NAV_GROUPS.flatMap((g) => g.items), ...ACCOUNT_ITEMS];

/** Pages rattachées à une entrée du menu (pour la mettre en évidence). */
export const NAV_ALIASES: Record<string, string[]> = {
  "/test-de-niveau": ["/profil", "/diagnostic", "/feuille-de-route"],
  "/outils-ia": ["/formation"],
};

export const TITLES: Record<string, string> = {
  "/": "Anglais pédagogique universitaire",
  "/tableau-de-bord": "Tableau de bord",
  "/cours": "Mes cours",
  "/outils-ia": "Outils IA",
  "/test-de-niveau": "Test de niveau",
  "/bibliotheque": "Bibliothèque terminologique",
  "/certifications": "Mes certifications",
  "/messagerie": "Messagerie",
  "/calendrier": "Calendrier",
  "/mon-universite": "Mon université",
  "/parametres": "Paramètres",
  "/profil": "Votre profil",
  "/diagnostic": "Test de positionnement",
  "/feuille-de-route": "Feuille de route",
  "/formation": "Espace de formation",
  "/admin": "Administration",
  "/confidentialite": "Politique de confidentialité",
  "/verifier-email": "Confirmation de l’adresse e-mail",
  "/reinitialiser-mot-de-passe": "Nouveau mot de passe",
};

export function pageTitle(pathname: string): string {
  return TITLES[pathname] ?? (pathname.startsWith("/cours/") ? "Mes cours" : "Anglais pédagogique");
}

/** Entrée de menu active pour une URL (y compris les pages rattachées et les sous-pages). */
export function activeNavItem(pathname: string): NavItem | undefined {
  return NAV_ITEMS.find(
    (item) => pathname === item.to || NAV_ALIASES[item.to]?.includes(pathname) || pathname.startsWith(`${item.to}/`)
  );
}

export type Crumb = { label: string; to?: string };

/** Fil d'Ariane : groupe › entrée de menu › page courante (si différente). */
export function breadcrumbs(pathname: string): Crumb[] {
  const item = activeNavItem(pathname);
  if (!item) return [{ label: pageTitle(pathname) }];
  const group = NAV_GROUPS.find((g) => g.items.includes(item));
  const trail: Crumb[] = [{ label: group?.label ?? "Compte" }];
  if (pathname === item.to) {
    trail.push({ label: item.label });
    return trail;
  }
  trail.push({ label: item.label, to: item.to });
  const segments = pathname.split("/").filter(Boolean);
  if (item.to === "/cours") {
    if (segments.length >= 2) trail.push({ label: "Cours", to: segments.length > 2 ? `/cours/${segments[1]}` : undefined });
    if (segments.length >= 3) trail.push({ label: "Leçon" });
  } else {
    trail.push({ label: pageTitle(pathname) });
  }
  return trail;
}
