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

export type LessonStatus = "locked" | "available" | "in_progress" | "completed";

export type CourseSummary = {
  id: string;
  title: string;
  title_fr: string;
  group: string;
  group_label: string;
  level: string;
  summary: string;
  cover: number;
  lessons_count: number;
  minutes_total: number;
  completed: number;
  status: "not_started" | "in_progress" | "completed";
  next_lesson_id: string | null;
  recommended: boolean;
};

export type CourseDetail = CourseSummary & {
  lessons: { id: string; title: string; minutes: number; status: LessonStatus; best_score: number | null }[];
};

export type Lesson = {
  course_id: string;
  course_title: string;
  index: number;
  total: number;
  status: LessonStatus;
  best_score: number | null;
  previous_lesson_id: string | null;
  next_lesson_id: string | null;
  pass_score: number;
  id: string;
  title: string;
  minutes: number;
  objectives: string[];
  intro: string;
  vocabulary: { en: string; fr: string; note: string }[];
  phrases: { en: string; usage: string }[];
  example: { title: string; text: string };
  pitfalls: string[];
  practice: { agent: string; prompt: string };
  exercises: { id: string; prompt: string; choices: { id: string; text: string }[] }[];
};

export type LessonResult = {
  score: number;
  passed: boolean;
  pass_score: number;
  saved: boolean;
  corrections: {
    id: string;
    correct: boolean;
    your_answer: string | null;
    correct_choice: string;
    correct_answer: string;
    explanation: string;
  }[];
};

export type DirectMessage = { id: number; body: string; created_at: string; from_me: boolean; read: boolean };

export type Contact = {
  user_id: number;
  display_name: string;
  email: string;
  role: "admin" | "member";
  unread: number;
  last_message: DirectMessage | null;
};

export type EventKind = "cours" | "examen" | "seance" | "echeance" | "autre";

export type CalendarEvent = {
  id: number;
  title: string;
  description: string;
  kind: EventKind;
  starts_at: string;
  ends_at: string | null;
  scope: "personal" | "organization";
  can_edit: boolean;
};

export type CalendarEventInput = {
  title: string;
  description?: string;
  kind: EventKind;
  starts_at: string;
  ends_at?: string | null;
  scope: "personal" | "organization";
};

/* ---------- IELTS ---------- */

export type IeltsModule = "academic" | "general";
export type IeltsSkill = "listening" | "reading" | "writing" | "speaking";
export type IeltsBands = Record<IeltsSkill, number>;

export type IeltsQuestion = {
  id: string;
  skill: "listening" | "reading";
  passage: string | null;
  script: string | null;
  prompt: string;
  choices: { id: string; text: string }[];
  index: number;
  total: number;
};

export type IeltsProductionFeedback = {
  criteria: Record<string, number>;
  feedback: string;
  tips: string[];
  words: number;
};

export type IeltsPlacementResult = {
  module: IeltsModule;
  overall: number;
  bands: IeltsBands;
  estimated: IeltsSkill[];
  weakest: IeltsSkill;
  focus: { skill: IeltsSkill; band: number; advice: string }[];
  feedback: Partial<Record<"writing" | "speaking", IeltsProductionFeedback>>;
  review: {
    skill: "listening" | "reading";
    band: number;
    prompt: string;
    correct: boolean;
    your_answer: string;
    correct_answer: string;
    explanation: string;
    script: string | null;
  }[];
  saved_id?: number;
};

export type IeltsAttempt = {
  attempt_id: string;
  module: IeltsModule;
  phase: "questions" | "writing" | "speaking" | "done";
  question: IeltsQuestion | null;
  task: { skill: "writing" | "speaking"; prompt: string; min_words: number } | null;
  result: IeltsPlacementResult | null;
};

export type IeltsSavedResult = {
  id: number;
  module: IeltsModule;
  overall: number;
  bands: IeltsBands;
  estimated: IeltsSkill[];
  feedback: IeltsPlacementResult["feedback"];
  created_at: string;
};

export type IeltsMe = {
  module: IeltsModule | null;
  target_band: number | null;
  latest: IeltsSavedResult | null;
  history: { id: number; overall: number; bands: IeltsBands; module: IeltsModule; created_at: string }[];
};
