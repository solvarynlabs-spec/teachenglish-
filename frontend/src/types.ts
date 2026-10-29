export type Option = { id: string; label: string };

export type Agent = { id: string; name: string; description: string };

export type Term = {
  domain: string;
  fr: string;
  en: string;
  definition_fr: string;
  example_en?: string;
};

export type User = {
  id: number;
  email: string;
  display_name: string;
  created_at: string;
};

export type SkillId = "amphi" | "vocab" | "interaction" | "recherche";

export type RoadmapModule = { agent: string; title: string; minutes: number };

export type ReviewItem = {
  prompt: string;
  skill: SkillId;
  level: string;
  correct: boolean;
  your_answer: string;
  correct_answer: string;
  explanation: string;
};

export type DiagnosticResult = {
  score: number;
  cefr: string;
  skill_scores: Record<string, number>;
  skill_levels?: Record<string, string>;
  strengths: string[];
  weaknesses: string[];
  roadmap: RoadmapModule[];
  review?: ReviewItem[];
  saved_id?: number;
  created_at?: string;
};

export type DiagnosticQuestion = {
  id: string;
  skill: SkillId;
  skill_label: string;
  prompt: string;
  choices: { id: string; text: string }[];
  index: number;
  total: number;
};

export type AttemptState = {
  attempt_id: string;
  question: DiagnosticQuestion | null;
  result: DiagnosticResult | null;
};

export type JourneyStep = "landing" | "onboarding" | "diagnostic" | "roadmap" | "train";

/** Profil côté navigateur (cache du compte, ou seule source en mode invité). */
export type LocalProfile = {
  name?: string;
  audience?: string;
  domain?: string;
  journeyStep?: JourneyStep;
  preferredAgent?: string | null;
  diagnostic?: DiagnosticResult;
  updatedAt?: string;
};

export type ServerProfile = {
  display_name: string;
  audience: string | null;
  domain: string | null;
  journey_step: JourneyStep | null;
  preferred_agent: string | null;
  updated_at: string | null;
};

export type Progress = {
  total_messages: number;
  conversations: number;
  active_days: number;
  last_activity: string | null;
  messages_by_agent: Record<string, number>;
  diagnostics_count: number;
  latest_diagnostic: (DiagnosticResult & { id: number }) | null;
  first_score: number | null;
  best_score: number | null;
};

export type Health = {
  status: string;
  ollama: string;
  configured_model: string;
  model_available?: boolean;
};

export type ChatMeta = {
  agent_id: string;
  agent_name: string;
  conversation_id: string;
  domain: string;
  audience: string;
  model: string;
};

export type ChatEvent =
  | ({ type: "meta" } & ChatMeta)
  | { type: "delta"; content: string }
  | ({ type: "done"; reply: string } & ChatMeta)
  | { type: "error"; detail: string };
