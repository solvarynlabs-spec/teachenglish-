import type { IconName } from "../components/Icon";
import type { Term } from "../types";

/** Icône (SVG) de chacun des 6 agents IA. */
export const AGENT_ICONS: Record<string, IconName> = {
  speaking: "mic",
  expliquer: "bulb",
  enseignant: "presentation",
  simulateur: "chat",
  recherche: "pen",
  quiz: "checkSquare",
};

/** Anciens agents → agent actuel (liens et préférences enregistrées avant le passage à 6 agents). */
export const LEGACY_AGENTS: Record<string, string> = {
  comparer: "expliquer",
  traduire: "expliquer",
  fiche: "expliquer",
  nlp: "expliquer",
  corpus: "expliquer",
  prononciation: "speaking",
  progression: "quiz",
};

export function resolveAgent(id: string | null | undefined): string | undefined {
  if (!id) return undefined;
  return LEGACY_AGENTS[id] ?? id;
}

export const SUGGESTIONS: Record<string, string[]> = {
  speaking: [
    "Let's practise opening a lecture in my discipline.",
    "Ask me one question a student might ask during my lecture.",
    "Correct my English after each answer.",
  ],
  expliquer: [
    "Explique le terme « signposting » pour un cours magistral.",
    "Quelle différence entre « assumption » et « hypothesis » en recherche ?",
    "Quel équivalent EN pour « travaux dirigés » et « soutenance de thèse » ?",
  ],
  enseignant: [
    "Prépare une séance de 30 min en anglais sur un thème de ma discipline.",
    "Donne 8 formules de transition pour structurer mon cours.",
    "Propose une mini-évaluation de fin de séance.",
  ],
  simulateur: [
    "Je fais un cours sur les algorithmes de tri en 2e année d’informatique. Pose-moi une question d’étudiant.",
    "Propose-moi une situation de cours dans ma discipline et commence.",
    "Pose-moi une question difficile d’étudiant sur un concept de base de ma discipline.",
  ],
  recherche: [
    "Aide-moi à structurer l’introduction orale de ma soutenance.",
    "Propose des phrases pour un abstract peer-reviewed.",
    "Simule 3 questions d’une conférence internationale.",
  ],
  quiz: [
    "Lance un quiz de 5 questions sur mon domaine.",
    "Teste-moi en FR → EN sur 3 termes de ma discipline.",
    "Fais un exercice à trous sur le signposting d’amphi, avec feedback.",
  ],
};

/** Raccourcis du coach oral (préparent une demande dans la zone de saisie). */
export const COACH_SHORTCUTS = [
  { id: "analyse", label: "Analyse", prompt: "Please analyse my last answer: clarity, structure and academic register." },
  { id: "correction", label: "Correction", prompt: "Please correct my last answer and suggest a more academic phrasing." },
  { id: "conseils", label: "Conseils", prompt: "Give me one practical tip to sound clearer in front of my students." },
];

export function promptForTerm(agentId: string, term: Term): string {
  const prompts: Record<string, string> = {
    speaking: `Let's practise the term “${term.en}” (${term.fr}) in English.`,
    expliquer: `Explique le terme « ${term.fr} » / “${term.en}”, avec ses équivalents et un exemple.`,
    enseignant: `Intègre « ${term.fr} » / “${term.en}” dans une mini-séance d’amphi.`,
    simulateur: `Pose-moi une question d’étudiant sur « ${term.fr} » / “${term.en}” pendant mon cours.`,
    recherche: `Utilise « ${term.fr} » / “${term.en}” dans une phrase d’article ou de conférence.`,
    quiz: `Interroge-moi sur le terme « ${term.fr} » / “${term.en}”.`,
  };
  return prompts[resolveAgent(agentId) ?? agentId] ?? `Travaille le terme « ${term.fr} » / “${term.en}”.`;
}
