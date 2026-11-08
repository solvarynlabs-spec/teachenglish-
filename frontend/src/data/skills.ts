/** Compétences du test de positionnement (cahier des charges §4.4), avec les libellés des anciens résultats. */
export const SKILL_LABELS: Record<string, string> = {
  grammar: "Grammaire et structure",
  vocab: "Vocabulaire académique",
  reading: "Compréhension écrite",
  listening: "Compréhension orale",
  amphi: "Expressions d’enseignement",
  writing: "Expression écrite",
  speaking: "Expression orale",
  // Anciennes compétences (diagnostics passés avant la version 2 du test)
  interaction: "Interaction étudiants",
  recherche: "Recherche & diffusion",
};

/** Ordre d'affichage dans le rapport. */
export const SKILL_ORDER = ["grammar", "vocab", "reading", "listening", "amphi", "writing", "speaking", "interaction", "recherche"];

export const CRITERIA_LABELS: Record<string, string> = {
  grammar: "Grammaire",
  vocabulary: "Vocabulaire",
  coherence: "Clarté et cohérence",
  register: "Registre académique",
  fluency: "Aisance",
};
