export type Option = { id: string; label: string };

export type Agent = { id: string; name: string; description: string };

export type Term = {
  domain: string;
  fr: string;
  en: string;
  definition_fr: string;
  example_en?: string;
  /** "org" : terme ajouté par l'établissement */
  source?: string;
};

export type User = {
  id: number;
  email: string;
  display_name: string;
  created_at: string;
  email_verified: boolean;
  is_admin: boolean;
  plan: string;
};

export type Usage = {
  plan: string;
  plan_label: string;
  limit: number;
  used: number;
  remaining: number;
  resets_at: string;
  source: "user" | "organization" | "guest";
};

export type Organization = {
  id: number;
  name: string;
  plan: string;
  plan_label: string;
  seats: number;
  members: number;
  role: "admin" | "member";
  created_at: string;
};

export type OrgMember = {
  user_id: number;
  email: string;
  display_name: string;
  role: "admin" | "member";
  joined_at: string;
  messages: number;
  last_activity: string | null;
  cefr: string | null;
  score: number | null;
};

export type OrgInvitation = {
  id: number;
  role: "admin" | "member";
  uses: number;
  max_uses: number;
  expires_at: string;
  status: "valid" | "revoked" | "expired" | "used_up";
  link?: string;
};

export type InvitationPreview = {
  status: "valid" | "revoked" | "expired" | "used_up" | "invalid";
  organization?: string;
  role?: string;
  already_member?: boolean;
};

export type OrgTerm = Term & { id: number; source: "org" };

export type AdminUser = {
  id: number;
  email: string;
  display_name: string;
  plan: string;
  is_admin: boolean;
  email_verified: boolean;
  organization: string | null;
  created_at: string;
};

export type AdminOrganization = {
  id: number;
  name: string;
  plan: string;
  seats: number;
  members: number;
  admins: string[];
  created_at: string;
};

export type Plan = { id: string; label: string; daily_messages: number; seats: number };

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
