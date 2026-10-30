import type { IconName } from "../components/Icon";
import type { Term } from "../types";

export const AGENT_ICONS: Record<string, IconName> = {
  speaking: "audioLines",
  expliquer: "lightbulb",
  comparer: "compare",
  traduire: "languages",
  quiz: "listChecks",
  corpus: "pilcrow",
  progression: "trendingUp",
  fiche: "notebook",
  enseignant: "presentation",
  prononciation: "waveform",
  nlp: "brain",
  recherche: "microscope",
};

/** Icône d'un agent (Sparkles par défaut : identité IA). */
export function agentIcon(id: string): IconName {
  return AGENT_ICONS[id] ?? "sparkle";
}

export const SUGGESTIONS: Record<string, string[]> = {
  speaking: [
    "Let's practise opening a lecture in my discipline.",
    "Ask me one question a student might ask during my lecture.",
    "Correct my English after each answer.",
  ],
  expliquer: [
    "Explique le terme « signposting » pour un cours magistral.",
    "Quelle est la définition spécialisée de « prescription » en médecine ?",
    "Donne la nuance entre sens courant et sens technique de « field » en physique.",
  ],
  comparer: [
    "Compare « efficience » et « efficacité » dans un article scientifique.",
    "Quelle différence entre « assumption » et « hypothesis » en recherche ?",
    "Faux amis FR/EN autour de « actual » / « actuel » en amphi.",
  ],
  traduire: [
    "Quel équivalent EN pour « cahier des charges » ?",
    "Traduis « travaux dirigés » et « travaux pratiques » pour un emploi du temps.",
    "Comment dire « soutenance de thèse » en anglais académique ?",
  ],
  quiz: [
    "Lance un quiz de 5 questions sur mon domaine.",
    "Teste-moi en FR → EN sur 3 termes de ma discipline.",
    "Fais un exercice à trous sur le signposting d’amphi, avec feedback.",
  ],
  corpus: [
    "Montre 3 exemples d’usage de « derive » en cours de physique.",
    "Quelles collocations typiques avec « hypothesis » dans un article ?",
    "Illustre « learning outcome » dans un syllabus.",
  ],
  progression: [
    "Voici mes scores : quiz 60 %, traduction 80 %. Que réviser ?",
    "Propose une mini-liste de 10 termes à revoir dans ma discipline.",
    "Quel plan sur 4 semaines pour enseigner en anglais ?",
  ],
  fiche: [
    "Fais une fiche de révision pour « protocole » / protocol.",
    "Crée 3 fiches sur le vocabulaire de ma discipline.",
    "Fiche courte : définition, exemple, piège, mini-exercice.",
  ],
  enseignant: [
    "Prépare une séance de 30 min en anglais sur un thème de ma discipline.",
    "Donne 8 formules de transition pour structurer mon cours.",
    "Propose une mini-évaluation de fin de séance.",
  ],
  prononciation: [
    "Comment prononcer « algorithm » ?",
    "Donne la prononciation approximative de 5 termes de ma discipline.",
    "Comment accentuer « hypothesis » et « hypotheses » ?",
  ],
  nlp: [
    "Explique le lien entre NLP et terminologie spécialisée.",
    "Comment l’extraction terminologique construit un glossaire ?",
    "Compare lemmatisation, stemming et embeddings pour les termes.",
  ],
  recherche: [
    "Aide-moi à structurer l’introduction orale de ma soutenance.",
    "Propose des phrases pour un abstract peer-reviewed.",
    "Simule 3 questions d’une conférence internationale.",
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
    expliquer: `Explique le terme « ${term.fr} » / “${term.en}”.`,
    comparer: `Compare « ${term.fr} » avec un terme proche du même domaine.`,
    traduire: `Donne les équivalents FR ↔ EN et l’usage de « ${term.fr} » / “${term.en}”.`,
    quiz: `Interroge-moi sur le terme « ${term.fr} » / “${term.en}”.`,
    corpus: `Donne 3 exemples d’usage de « ${term.fr} » / “${term.en}”.`,
    progression: `Ajoute « ${term.fr} » à ma liste de révision et propose la suite.`,
    fiche: `Fais une fiche de révision pour « ${term.fr} » / “${term.en}”.`,
    enseignant: `Intègre « ${term.fr} » / “${term.en}” dans une mini-séance d’amphi.`,
    prononciation: `Comment prononcer “${term.en}” (${term.fr}) ?`,
    recherche: `Utilise « ${term.fr} » / “${term.en}” dans une phrase d’article ou de conférence.`,
    nlp: `Quel rôle a « ${term.fr} » / “${term.en}” en NLP pour la terminologie ?`,
  };
  return prompts[agentId] ?? `Travaille le terme « ${term.fr} » / “${term.en}”.`;
}
