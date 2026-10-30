/** Compétences évaluées par le test de positionnement (clés de skill_scores). */
export const SKILL_LABELS: Record<string, string> = {
  amphi: "Cours magistral & signposting",
  vocab: "Vocabulaire scientifique",
  interaction: "Interaction étudiants",
  recherche: "Recherche & diffusion",
};

/** Couleur de chaque compétence (tokens --skill-*, toujours accompagnée du libellé). */
export const SKILL_COLORS: Record<string, string> = {
  amphi: "var(--skill-lecture)",
  vocab: "var(--skill-vocab)",
  interaction: "var(--skill-interaction)",
  recherche: "var(--skill-research)",
};
