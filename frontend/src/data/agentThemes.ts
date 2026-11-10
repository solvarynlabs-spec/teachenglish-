/**
 * Identité visuelle de chaque outil IA : couleur, photo (Wikimedia Commons, voir static/img/credits.json),
 * accroche, étapes et libellés de la conversation. Chaque agent a ainsi sa propre interface.
 */
export type AgentTheme = {
  accent: string;
  soft: string;
  photo: string;
  credit: string;
  kicker: string;
  tagline: string;
  steps: [string, string, string];
  /** Libellé des réponses de l’IA et des messages de l’utilisateur dans la conversation. */
  aiLabel: string;
  userLabel: string;
};

export const AGENT_THEMES: Record<string, AgentTheme> = {
  speaking: {
    accent: "#0f7b5f",
    soft: "#e6f4ef",
    photo: "/static/img/outils/speaking.jpg",
    credit: "Grupoaula12 · CC BY-SA 4.0",
    kicker: "Expression orale",
    tagline: "Entraînez l’anglais d’amphi, de TD et de conférence à l’oral.",
    steps: ["Parlez au micro ou écrivez", "Le coach vous répond à voix haute", "Demandez une analyse ou une correction"],
    aiLabel: "Coach",
    userLabel: "Vous",
  },
  expliquer: {
    accent: "#1f5fbf",
    soft: "#eef3fb",
    photo: "/static/img/outils/expliquer.jpg",
    credit: "Preply.com Images · CC BY 2.0",
    kicker: "Langue et terminologie",
    tagline: "Grammaire, vocabulaire de discipline, faux amis, traductions et fiches de révision.",
    steps: ["Choisissez le type d’explication", "Saisissez le mot ou la phrase", "Recevez une explication avec exemples"],
    aiLabel: "Explication",
    userLabel: "Votre question",
  },
  enseignant: {
    accent: "#0e6e8c",
    soft: "#e7f3f7",
    photo: "/static/img/outils/seance-amphi.jpg",
    credit: "Tungsten · domaine public",
    kicker: "Préparation de cours",
    tagline: "Concevez une séance de cours, de TD ou de TP en anglais, prête à être donnée.",
    steps: ["Indiquez le thème et le format", "Recevez le plan minuté et les formules utiles", "Ajustez le plan dans la conversation"],
    aiLabel: "Plan de séance",
    userLabel: "Votre demande",
  },
  simulateur: {
    accent: "#b4461b",
    soft: "#fbefe9",
    photo: "/static/img/outils/simulateur.jpg",
    credit: "Heidy Garcia · CC BY 4.0",
    kicker: "Simulation d’enseignement",
    tagline: "Un étudiant virtuel vous pose une question : répondez en anglais, puis recevez une évaluation détaillée.",
    steps: ["Décrivez votre cours", "Répondez à la question de l’étudiant", "Recevez une note de 1 à 5 par critère"],
    aiLabel: "Étudiant virtuel",
    userLabel: "Vous (enseignant)",
  },
  recherche: {
    accent: "#6b3fa0",
    soft: "#f3eefa",
    photo: "/static/img/outils/recherche.jpg",
    credit: "IAEA Imagebank · CC BY 2.0",
    kicker: "Recherche et publication",
    tagline: "Abstract, article, réponse aux relecteurs, soutenance et conférence internationale.",
    steps: ["Choisissez le document", "Donnez votre sujet ou votre brouillon", "Recevez un texte rédigé et commenté"],
    aiLabel: "Rédaction",
    userLabel: "Votre demande",
  },
  quiz: {
    accent: "#a1520c",
    soft: "#fbf1e6",
    photo: "/static/img/outils/quiz.jpg",
    credit: "Philip Halling · CC BY-SA 2.0",
    kicker: "Entraînement",
    tagline: "Des exercices corrigés sur votre discipline : QCM, textes à trous, traduction.",
    steps: ["Réglez le quiz", "Répondez question par question", "Recevez la correction et votre score"],
    aiLabel: "Quiz",
    userLabel: "Vos réponses",
  },
};

export const DEFAULT_THEME = AGENT_THEMES.expliquer;

export function themeOf(agentId: string | undefined): AgentTheme {
  return (agentId && AGENT_THEMES[agentId]) || DEFAULT_THEME;
}

/** Les six critères du simulateur d’enseignement (cahier des charges §4.10). */
export const SIMULATOR_CRITERIA = [
  "Pertinence de la réponse",
  "Clarté de l’explication",
  "Grammaire",
  "Vocabulaire académique",
  "Structure logique",
  "Capacité à clarifier le concept",
];
