import type { DiagnosticResult, JourneyStep, LocalProfile, ServerProfile } from "../types";

export const STORAGE_KEY = "teachinenglish_profile";

/** Ancien format (frontend JS) : diagnostic.skillScores en camelCase. */
type LegacyDiagnostic = Omit<DiagnosticResult, "skill_scores"> & { skillScores?: Record<string, number> };

export function normalizeDiagnostic(diag: unknown): DiagnosticResult | undefined {
  if (!diag || typeof diag !== "object") return undefined;
  const d = diag as DiagnosticResult & LegacyDiagnostic;
  const { skillScores, ...rest } = d;
  return { ...rest, skill_scores: d.skill_scores ?? skillScores ?? {} };
}

export function readProfile(): LocalProfile | null {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!raw || typeof raw !== "object") return null;
    return { ...raw, diagnostic: normalizeDiagnostic(raw.diagnostic) };
  } catch {
    return null;
  }
}

export function writeProfile(profile: LocalProfile | null) {
  try {
    if (profile) localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* stockage indisponible (navigation privée) : le profil reste en mémoire */
  }
}

/** Champs du profil local → champs de PUT /api/me/profile (seuls ceux présents dans `patch`). */
export function toServerFields(patch: Partial<LocalProfile>): Partial<Omit<ServerProfile, "updated_at">> {
  const fields: Partial<Omit<ServerProfile, "updated_at">> = {};
  if ("name" in patch && patch.name) fields.display_name = patch.name;
  if ("audience" in patch) fields.audience = patch.audience ?? null;
  if ("domain" in patch) fields.domain = patch.domain ?? null;
  if ("journeyStep" in patch) fields.journey_step = patch.journeyStep ?? null;
  if ("preferredAgent" in patch) fields.preferred_agent = patch.preferredAgent ?? null;
  if ("institution" in patch) fields.institution = patch.institution || null;
  if ("faculty" in patch) fields.faculty = patch.faculty || null;
  if ("objectives" in patch) fields.objectives = patch.objectives ?? [];
  if ("learningFormat" in patch) fields.learning_format = patch.learningFormat || null;
  if ("selfLevel" in patch) fields.self_level = patch.selfLevel || null;
  if ("showAchievements" in patch) fields.show_achievements = patch.showAchievements;
  return fields;
}

export function fromServer(
  server: ServerProfile,
  diagnostics: DiagnosticResult[],
  fallbackName: string
): LocalProfile {
  return {
    name: server.display_name || fallbackName,
    audience: server.audience ?? undefined,
    domain: server.domain ?? undefined,
    journeyStep: (server.journey_step ?? (diagnostics.length ? "roadmap" : "onboarding")) as JourneyStep,
    preferredAgent: server.preferred_agent,
    institution: server.institution ?? undefined,
    faculty: server.faculty ?? undefined,
    objectives: server.objectives ?? [],
    learningFormat: server.learning_format ?? undefined,
    selfLevel: server.self_level ?? undefined,
    showAchievements: server.show_achievements ?? true,
    diagnostic: normalizeDiagnostic(diagnostics[0]),
    updatedAt: server.updated_at ?? undefined,
  };
}

export const ROUTES: Record<JourneyStep, string> = {
  landing: "/",
  onboarding: "/profil",
  diagnostic: "/diagnostic",
  roadmap: "/feuille-de-route",
  train: "/formation",
};

/** Où reprendre le parcours pour un profil donné. */
export function resumeRoute(profile: LocalProfile | null): string {
  if (!profile) return ROUTES.landing;
  if (profile.journeyStep === "train") return ROUTES.train;
  if (profile.diagnostic) return ROUTES.roadmap;
  if (profile.audience && profile.domain) return ROUTES.diagnostic;
  return ROUTES.landing;
}

export function initials(name: string | undefined): string {
  const parts = (name || "").replace(/^(dr|pr|prof)\.?\s+/i, "").trim().split(/\s+/).filter(Boolean);
  return parts.slice(0, 2).map((p) => p[0].toUpperCase()).join("") || "TI";
}
