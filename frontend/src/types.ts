export type Option = { id: string; label: string };

export type Agent = { id: string; name: string; description: string };

export type Term = {
  domain: string;
  fr: string;
  en: string;
  definition_fr: string;
  definition_en?: string;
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
  role: Role;
  plan: string;
};

export type Role = "learner" | "instructor" | "coordinator" | "admin";

export type ProfileOptions = {
  objectives: Option[];
  formats: Option[];
  levels: Option[];
  roles: Option[];
};

export type AuditEntry = {
  id: number;
  action: string;
  actor: string | null;
  target_type: string;
  target_id: number | null;
  target: string | null;
  details: Record<string, unknown>;
  created_at: string;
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
  role: Role;
  status: "active" | "suspended";
  email_verified: boolean;
  organization: string | null;
  created_at: string;
  requested_role?: string | null;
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

export type SkillId = "grammar" | "vocab" | "reading" | "listening" | "amphi" | "interaction" | "recherche";
export type ProductionSkill = "writing" | "speaking";

export type RoadmapModule = { agent: string; title: string; minutes: number };

export type ReviewItem = {
  prompt: string;
  skill: SkillId;
  level: string;
  correct: boolean;
  your_answer: string;
  correct_answer: string;
  explanation: string;
  passage?: string | null;
  script?: string | null;
};

export type ProductionFeedback = {
  level: string;
  criteria: Record<string, string>;
  feedback: string;
  tips: string[];
  words: number;
};

/** Rapport détaillé du test (version 2, cahier des charges §4.4). */
export type DiagnosticDetails = {
  version?: number;
  not_assessed?: string[];
  recommendations?: { skill: string; text: string }[];
  feedback?: Partial<Record<ProductionSkill, ProductionFeedback>>;
  skill_levels?: Record<string, string>;
};

export type DiagnosticResult = {
  score: number;
  cefr: string;
  skill_scores: Record<string, number>;
  skill_levels?: Record<string, string>;
  strengths: string[];
  weaknesses: string[];
  roadmap: RoadmapModule[];
  details?: DiagnosticDetails | null;
  review?: ReviewItem[];
  saved_id?: number;
  created_at?: string;
};

export type DiagnosticQuestion = {
  id: string;
  skill: SkillId;
  skill_label: string;
  prompt: string;
  passage?: string | null;
  script?: string | null;
  choices: { id: string; text: string }[];
  index: number;
  total: number;
};

export type DiagnosticTask = {
  skill: ProductionSkill;
  skill_label: string;
  prompt: string;
  min_words: number;
  index: number;
  total: number;
};

export type AttemptState = {
  attempt_id: string;
  phase: "questions" | ProductionSkill | "done";
  question: DiagnosticQuestion | null;
  task: DiagnosticTask | null;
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
  institution?: string;
  faculty?: string;
  objectives?: string[];
  learningFormat?: string;
  selfLevel?: string;
  showAchievements?: boolean;
  diagnostic?: DiagnosticResult;
  updatedAt?: string;
};

export type ServerProfile = {
  display_name: string;
  audience: string | null;
  domain: string | null;
  journey_step: JourneyStep | null;
  preferred_agent: string | null;
  institution: string | null;
  faculty: string | null;
  objectives: string[];
  learning_format: string | null;
  self_level: string | null;
  show_achievements?: boolean;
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
  category: string;
  category_label: string;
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

/* ---------- Cours en ligne (séances en direct) ---------- */

export type LiveSession = {
  id: number;
  title: string;
  description: string;
  starts_at: string;
  ends_at: string;
  duration_min: number;
  level: string;
  scope: LiveAudience;
  kind: LiveKind;
  invitees: string[];
  status: "scheduled" | "cancelled";
  host: string;
  attendees: number;
  registered: boolean;
  can_edit: boolean;
  state: "upcoming" | "live" | "past" | "cancelled";
  meeting_url: string | null;
  in_app: boolean;
  in_room: number;
};

export type RoomPeer = { id: number; name: string; joined_at: number };
export type RoomSignal = { type: "offer" | "answer" | "ice" | "bye"; data: Record<string, unknown> | null; from: number };

/** Rôle choisi à l’inscription : Étudiant et Professeur tout de suite, Administrateur sur validation. */
export type SignupRole = "etudiant" | "professeur" | "administrateur";

export type LiveAudience = "platform" | "organization" | "invited";

/** cours : un professeur avec ses étudiants · conference : des professeurs entre eux, avec un organisateur */
export type LiveKind = "cours" | "conference";

export type LiveSessionInput = {
  kind: LiveKind;
  title: string;
  description: string;
  starts_at: string;
  duration_min: number;
  meeting_url: string;
  level: string;
  scope: LiveAudience;
  invitees: number[];
  invite_emails?: string[];
  instant: boolean;
};

export type LivePerson = { id: number; name: string; email: string; role: string };

/* ---------- Parcours personnalisé (cahier des charges §4.5) ---------- */

export type PathLesson = {
  id: string;
  title: string;
  minutes: number;
  status: LessonStatus;
  best_score: number | null;
  attempts: number;
};

export type PathModule = {
  category: string;
  category_label: string;
  course_id: string;
  title: string;
  title_fr: string;
  level: string;
  summary: string;
  reasons: string[];
  completed: number;
  total: number;
  minutes_left: number;
  done: boolean;
  next_lesson: { id: string; title: string } | null;
  lessons: PathLesson[];
};

export type ExtraPractice = {
  kind: "lesson" | "skill";
  course_id?: string;
  lesson_id?: string;
  skill?: string;
  title: string;
  reason: string;
  agent: string;
  prompt: string | null;
};

export type LearningPath = {
  modules: PathModule[];
  next: { course_id: string; lesson_id: string; title: string; module: string } | null;
  extra_practice: ExtraPractice[];
  personalised: boolean;
  signed_in: boolean;
};

/* ---------- Correction de texte par l'IA (cahier des charges §4.8) ---------- */

export type WritingCorrection = {
  id: string;
  start: number;
  end: number;
  original: string;
  replacement: string;
  category: string;
  category_label: string;
  explanation: string;
};

export type WritingResult = {
  text: string;
  domain: string | null;
  words: number;
  corrections: WritingCorrection[];
  alternatives: { original: string; suggestion: string; note: string }[];
  suggestions: string[];
  summary: string;
  corrected_text: string;
  ai_generated: boolean;
};

/* ---------- Tableau de bord de l'apprenant (cahier des charges §4.11) ---------- */

export type DashboardData = {
  lessons: {
    completed: number;
    in_progress: number;
    total: number;
    recently_completed: { course_id: string; lesson_id: string; course: string; title: string; best_score: number | null; completed_at: string }[];
    pending: { course_id: string; lesson_id: string; course: string; title: string; best_score: number | null; attempts: number }[];
  };
  assessments: { id: number; cefr: string; score: number; created_at: string }[];
  skills: { skill: string; score: number; level: string | null; change: number | null }[];
  recent_exercises: { course_id: string; lesson_id: string; course: string; title: string; score: number; passed: boolean; created_at: string }[];
  activity: {
    days: { date: string; lessons: number; messages: number; corrections: number; tests: number; total: number }[];
    active_days: number;
    streak: number;
    events: { kind: string; at: string; title: string; detail: string; passed: boolean }[];
  };
  achievements: { id: string; label: string; description: string; earned: boolean }[] | null;
  current_module: { course_id: string; title: string; category: string; category_label: string; completed: number; total: number } | null;
  next: { course_id: string; lesson_id: string; title: string; module: string } | null;
  recommendations: ExtraPractice[];
};

/* ---------- Administration (cahier des charges §4.13, §5.4, §5.5) ---------- */

export type ContentExercise = { id: string; prompt: string; choices: { id: string; text: string }[]; answer: string; explanation: string };

export type ContentLesson = {
  id: string;
  title: string;
  minutes: number;
  objectives: string[];
  intro: string;
  vocabulary: { en: string; fr: string; note: string }[];
  phrases: { en: string; usage: string }[];
  example: { title: string; text: string };
  pitfalls: string[];
  exercises: ContentExercise[];
  practice: { agent: string; prompt: string };
};

export type ContentCourse = {
  id: string;
  title: string;
  title_fr: string;
  group: string;
  category: string;
  domains: string[];
  level: string;
  summary: string;
  cover: number;
  lessons: ContentLesson[];
};

export type ContentSummary = {
  id: string;
  title: string;
  category: string;
  lessons: number;
  origin: "base" | "custom";
  status: "published" | "draft" | "archived";
  has_draft: boolean;
  edited: boolean;
  updated_at: string | null;
  validated_at: string | null;
};

export type ContentDetail = {
  id: string;
  origin: "base" | "custom";
  archived: boolean;
  has_draft: boolean;
  published: boolean;
  data: ContentCourse;
  validated_at: string | null;
  updated_at: string | null;
};

export type ContentMeta = { groups: Option[]; modules: Option[]; domains: Option[]; agents: { id: string; name: string }[] };

export type AdminDiscipline = { id: string; label: string; description: string; builtin: boolean; active: boolean };

export type AdminLimits = {
  plans: Record<string, number>;
  guest_daily: number;
  organizations: Record<string, number>;
  correction_max_chars: number;
  corrections_daily: number | null;
  voice_max_seconds: number;
};

export type AIUsage = {
  days: { date: string; chat: number; corrections: number; gradings: number }[];
  totals: { chat: number; corrections: number; gradings: number };
  top_users: { id: number; email: string; requests: number; plan: string | null; daily_limit_override: number | null }[];
};

export type AdminReport = {
  id: number;
  source: string;
  agent_id: string | null;
  excerpt: string;
  reason: string;
  reason_label: string;
  comment: string;
  status: "open" | "resolved" | "dismissed";
  resolution_note: string;
  reporter: string | null;
  created_at: string;
  resolved_at: string | null;
};

export type AdminReports = { counts: Record<string, number>; reasons: Option[]; reports: AdminReport[] };

export type ServerError = { at: string; method: string; path: string; status: number; request_id: string; error: string | null };

/* ---------- Notifications (cahier des charges §4.12) ---------- */

export type NotificationItem = {
  id: number;
  kind: string;
  kind_label: string;
  title: string;
  body: string;
  link: string;
  created_at: string;
  read: boolean;
};

export type NotificationList = { unread: number; items: NotificationItem[] };

export type NotificationPreferences = {
  preferences: Record<string, boolean>;
  kinds: { id: string; label: string; optional: boolean }[];
};

/* ---------- Coordination de l'établissement (cahier des charges §3.5) ---------- */

export type OrgProgram = {
  id: number;
  title: string;
  description: string;
  courses: { id: string; title: string; lessons: number }[];
  due_date: string | null;
  archived: boolean;
  created_at: string;
  progress?: { completed: number; total: number; done: boolean };
};

export type OrgReport = {
  members: number;
  active_members: number;
  active_days: number;
  tested_members: number;
  level_distribution: Record<string, number> | null;
  min_group: number;
  lessons_completed: number;
  lessons_per_member: number;
  courses: { id: string; title: string; completed: number; in_progress: number }[];
  programs: (OrgProgram & {
    members_completed: number;
    members_in_progress: number;
    members_not_started: number;
    completion_rate: number;
  })[];
  generated_at: string;
};

export type ProgramInput = { title: string; description: string; course_ids: string[]; due_date: string | null };
