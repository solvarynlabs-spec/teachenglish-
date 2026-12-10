import type {
  SignupRole,
  LivePerson,
  LiveSession,
  RoomPeer,
  RoomSignal,
  LiveSessionInput,
  LiveKind,
  AdminOrganization,
  CalendarEvent,
  CalendarEventInput,
  Contact,
  DirectMessage,
  CourseDetail,
  CourseSummary,
  Lesson,
  LessonResult,
  AdminDiscipline,
  AdminLimits,
  AdminReports,
  AdminUser,
  AIUsage,
  ContentCourse,
  ContentDetail,
  ContentMeta,
  ContentSummary,
  ServerError,
  AuditEntry,
  ProfileOptions,
  Role,
  Agent,
  AttemptState,
  ChatEvent,
  ChatMeta,
  DiagnosticResult,
  Health,
  InvitationPreview,
  DashboardData,
  LearningPath,
  OrgProgram,
  OrgReport,
  ProgramInput,
  NotificationList,
  NotificationPreferences,
  WritingResult,
  Option,
  OrgInvitation,
  OrgMember,
  OrgTerm,
  Organization,
  Plan,
  ProductionSkill,
  Progress,
  ServerProfile,
  Term,
  Usage,
  User,
} from "../types";
import { getLang } from "../i18n";
import { parseNdjson } from "./ndjson";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

type FastApiDetail = string | { loc?: (string | number)[]; msg?: string }[] | undefined;

export function describeError(detail: FastApiDetail, status: number): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail.length) {
    const first = detail[0];
    const field = first.loc?.[first.loc.length - 1];
    if (field === "password") return "Le mot de passe doit contenir au moins 8 caractères.";
    if (field === "email") return "Adresse e-mail invalide.";
    return first.msg || "Données invalides.";
  }
  return status >= 500 ? "Erreur serveur. Réessayez." : "La requête a échoué.";
}

async function request<T>(path: string, { method = "GET", body }: { method?: string; body?: unknown } = {}): Promise<T> {
  const response = await fetch(path, {
    method,
    credentials: "same-origin",
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (response.status === 204) return null as T;
  let data: { detail?: FastApiDetail } | null = null;
  try {
    data = await response.json();
  } catch {
    /* corps vide */
  }
  if (!response.ok) throw new ApiError(describeError(data?.detail, response.status), response.status);
  return data as T;
}

export const api = {
  agents: () => request<Agent[]>("/api/agents"),
  domains: () => request<Option[]>("/api/domains"),
  audiences: () => request<Option[]>("/api/audiences"),
  health: () => request<Health>("/api/health"),
  models: () => request<{ default: string; models: Option[] }>("/api/models"),
  terms: (domain: string, q = "") => {
    const params = new URLSearchParams({ domain });
    if (q.trim()) params.set("q", q.trim());
    return request<{ domain: string; domain_label: string; count: number; terms: Term[] }>(`/api/terms?${params}`);
  },

  termsAll: (q = "") =>
    request<{ count: number; terms: Term[] }>(`/api/terms/all?${new URLSearchParams(q.trim() ? { q: q.trim() } : {})}`),
  me: () => request<User>("/api/auth/me"),
  authProviders: () => request<{ google: boolean }>("/api/auth/providers"),
  contentMeta: () => request<ContentMeta>("/api/admin/content/meta"),
  contentCourses: () => request<ContentSummary[]>("/api/admin/content/courses"),
  contentCourse: (id: string) => request<ContentDetail>(`/api/admin/content/courses/${encodeURIComponent(id)}`),
  contentCreate: (data: ContentCourse) => request<ContentDetail>("/api/admin/content/courses", { method: "POST", body: { data } }),
  contentSave: (id: string, data: ContentCourse) =>
    request<ContentDetail>(`/api/admin/content/courses/${encodeURIComponent(id)}`, { method: "PUT", body: { data } }),
  contentPublish: (id: string) => request<ContentDetail>(`/api/admin/content/courses/${encodeURIComponent(id)}/publish`, { method: "POST" }),
  contentDiscard: (id: string) => request<unknown>(`/api/admin/content/courses/${encodeURIComponent(id)}/draft`, { method: "DELETE" }),
  contentArchive: (id: string, archived: boolean) =>
    request<ContentDetail>(`/api/admin/content/courses/${encodeURIComponent(id)}/archive`, { method: "POST", body: { archived } }),
  contentReset: (id: string) => request<ContentDetail>(`/api/admin/content/courses/${encodeURIComponent(id)}/reset`, { method: "POST" }),
  adminDisciplines: () => request<AdminDiscipline[]>("/api/admin/disciplines"),
  adminCreateDiscipline: (id: string, label: string, description: string) =>
    request<AdminDiscipline>("/api/admin/disciplines", { method: "POST", body: { id, label, description } }),
  adminUpdateDiscipline: (id: string, fields: { label?: string; description?: string; active?: boolean }) =>
    request<AdminDiscipline>(`/api/admin/disciplines/${encodeURIComponent(id)}`, { method: "PATCH", body: fields }),
  adminLimits: () => request<AdminLimits>("/api/admin/limits"),
  adminSaveLimits: (fields: Partial<AdminLimits>) => request<AdminLimits>("/api/admin/limits", { method: "PUT", body: fields }),
  adminUserLimit: (id: number, daily_limit: number | null) =>
    request<unknown>(`/api/admin/users/${id}/limit`, { method: "PUT", body: { daily_limit } }),
  adminAIUsage: (days = 14) => request<AIUsage>(`/api/admin/ai-usage?days=${days}`),
  adminReports: (status = "open") => request<AdminReports>(`/api/admin/reports?status=${status}`),
  adminReviewReport: (id: number, status: string, resolution_note: string) =>
    request<unknown>(`/api/admin/reports/${id}`, { method: "PATCH", body: { status, resolution_note } }),
  adminErrors: () => request<{ total_since_start: number; recent: ServerError[] }>("/api/admin/errors"),
  reportAI: (report: { source: string; agent_id?: string; excerpt: string; reason: string; comment: string }) =>
    request<unknown>("/api/ai-reports", { method: "POST", body: report }),
  publicLimits: () =>
    request<{
      voice_max_seconds: number;
      correction_max_chars: number;
      ai_provider?: "self_hosted" | "external";
      ai_provider_name?: string;
    }>("/api/limits"),
  notifications: () => request<NotificationList>("/api/notifications"),
  readNotification: (id: number) => request<NotificationList>(`/api/notifications/${id}/read`, { method: "POST" }),
  readAllNotifications: () => request<NotificationList>("/api/notifications/read-all", { method: "POST" }),
  notificationPreferences: () => request<NotificationPreferences>("/api/me/notification-preferences"),
  saveNotificationPreferences: (prefs: Record<string, boolean>) =>
    request<NotificationPreferences>("/api/me/notification-preferences", { method: "PUT", body: prefs }),
  sendAnnouncement: (announcement: { title: string; body: string; link: string; role?: string }) =>
    request<{ sent: number }>("/api/admin/announcements", { method: "POST", body: announcement }),
  orgPrograms: () => request<{ programs: OrgProgram[]; can_manage: boolean }>("/api/org/programs"),
  createProgram: (program: ProgramInput) => request<OrgProgram>("/api/org/programs", { method: "POST", body: program }),
  updateProgram: (id: number, program: ProgramInput) => request<OrgProgram>(`/api/org/programs/${id}`, { method: "PUT", body: program }),
  archiveProgram: (id: number) => request<null>(`/api/org/programs/${id}`, { method: "DELETE" }),
  orgReport: () => request<OrgReport>("/api/org/report"),
  inviteByEmail: (emails: string[], message: string) =>
    request<{ sent: string[]; already_members: string[] }>("/api/org/invite-emails", { method: "POST", body: { emails, message } }),
  dashboard: () => request<DashboardData>("/api/me/dashboard"),
  correctWriting: (text: string, domain: string | null) =>
    request<WritingResult>("/api/writing/correct", { method: "POST", body: { text, domain } }),
  learningPath: (params: Record<string, string | undefined> = {}) => {
    const query = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => Boolean(e[1])));
    return request<LearningPath>(`/api/path?${query}`);
  },
  profileOptions: () => request<ProfileOptions>("/api/profile-options"),
  adminAudit: (page = 1) => request<AuditEntry[]>(`/api/admin/audit?page=${page}`),
  register: (email: string, password: string, display_name: string, signup_role: SignupRole = "etudiant") =>
    request<User>("/api/auth/register", { method: "POST", body: { email, password, display_name, accept_terms: true, signup_role } }),
  login: (email: string, password: string) =>
    request<User>("/api/auth/login", { method: "POST", body: { email, password } }),
  logout: () => request<null>("/api/auth/logout", { method: "POST" }),

  profile: () => request<ServerProfile>("/api/me/profile"),
  updateProfile: (fields: Partial<Omit<ServerProfile, "updated_at">>) =>
    request<ServerProfile>("/api/me/profile", { method: "PUT", body: fields }),
  diagnostics: () => request<(DiagnosticResult & { id: number })[]>("/api/me/diagnostics"),
  saveDiagnostic: (result: DiagnosticResult) =>
    request<DiagnosticResult>("/api/me/diagnostics", {
      method: "POST",
      body: {
        score: result.score,
        cefr: result.cefr,
        skill_scores: result.skill_scores,
        strengths: result.strengths,
        weaknesses: result.weaknesses,
        roadmap: result.roadmap,
        details: result.details ?? null,
      },
    }),
  progress: () => request<Progress>("/api/me/progress"),

  usage: () => request<Usage>("/api/me/usage"),
  contact: (form: Record<string, string>) =>
    request<{ detail: string }>("/api/contact", { method: "POST", body: form }),
  paymentConfig: () => request<{ enabled: boolean }>("/api/payments/config"),
  checkout: (body: { kind: string; full_name: string; phone: string }) =>
    request<{ payment_url: string }>("/api/payments/checkout", { method: "POST", body }),
  paymentStatus: (token: string) =>
    request<{ status: "pending" | "paid" | "failed"; kind: string; label: string; amount: number; plan_expires_at: string | null }>(
      `/api/payments/status/${encodeURIComponent(token)}`
    ),
  deleteAccount: (password: string) => request<null>("/api/me", { method: "DELETE", body: { password } }),

  verifyEmail: (token: string) => request<User>("/api/auth/verify-email", { method: "POST", body: { token } }),
  resendVerification: () => request<{ status: string }>("/api/auth/verify-email/resend", { method: "POST" }),
  forgotPassword: (email: string) =>
    request<{ detail: string }>("/api/auth/password/forgot", { method: "POST", body: { email } }),
  resetPassword: (token: string, password: string) =>
    request<null>("/api/auth/password/reset", { method: "POST", body: { token, password } }),
  changePassword: (current_password: string, new_password: string) =>
    request<null>("/api/auth/password", { method: "PUT", body: { current_password, new_password } }),

  org: () => request<Organization | null>("/api/org"),
  createOrg: (name: string) => request<Organization>("/api/org", { method: "POST", body: { name } }),
  renameOrg: (name: string) => request<Organization>("/api/org", { method: "PATCH", body: { name } }),
  leaveOrg: () => request<null>("/api/org/leave", { method: "POST" }),
  orgMembers: () => request<OrgMember[]>("/api/org/members"),
  setMemberRole: (userId: number, role: "admin" | "member") =>
    request<unknown>(`/api/org/members/${userId}`, { method: "PATCH", body: { role } }),
  removeMember: (userId: number) => request<null>(`/api/org/members/${userId}`, { method: "DELETE" }),
  orgInvitations: () => request<OrgInvitation[]>("/api/org/invitations"),
  createInvitation: (role: "admin" | "member", max_uses: number, days: number) =>
    request<OrgInvitation>("/api/org/invitations", { method: "POST", body: { role, max_uses, days } }),
  revokeInvitation: (id: number) => request<null>(`/api/org/invitations/${id}`, { method: "DELETE" }),
  invitation: (token: string) => request<InvitationPreview>(`/api/invitations/${encodeURIComponent(token)}`),
  acceptInvitation: (token: string) =>
    request<Organization>(`/api/invitations/${encodeURIComponent(token)}/accept`, { method: "POST" }),
  orgTerms: () => request<OrgTerm[]>("/api/org/terms"),
  addOrgTerm: (term: Omit<Term, "source">) => request<OrgTerm>("/api/org/terms", { method: "POST", body: term }),
  updateOrgTerm: (id: number, term: Omit<Term, "source">) =>
    request<OrgTerm>(`/api/org/terms/${id}`, { method: "PUT", body: term }),
  deleteOrgTerm: (id: number) => request<null>(`/api/org/terms/${id}`, { method: "DELETE" }),

  adminStats: () =>
    request<{ users: number; verified_users: number; suspended_users: number; organizations: number; messages_today: number; messages_total: number }>(
      "/api/admin/stats"
    ),
  adminPlans: () => request<Plan[]>("/api/admin/plans"),
  adminUsers: (q = "") => request<AdminUser[]>(`/api/admin/users?${new URLSearchParams({ q })}`),
  adminDecideRoleRequest: (id: number, accept: boolean) =>
    request<{ id: number; role: string; requested_role: string | null }>(`/api/admin/users/${id}/role-request`, {
      method: "POST",
      body: { accept },
    }),
  adminUpdateUser: (id: number, fields: { plan?: string; is_admin?: boolean; role?: Role; status?: "active" | "suspended" }) =>
    request<unknown>(`/api/admin/users/${id}`, { method: "PATCH", body: fields }),
  adminOrganizations: () => request<AdminOrganization[]>("/api/admin/organizations"),
  adminUpdateOrganization: (id: number, fields: { plan?: string; seats?: number }) =>
    request<unknown>(`/api/admin/organizations/${id}`, { method: "PATCH", body: fields }),

  messageContacts: () => request<{ organization: string | null; contacts: Contact[] }>("/api/messages/contacts"),
  unreadMessages: () => request<{ count: number }>("/api/messages/unread"),
  messageThread: (userId: number) =>
    request<{ contact: { user_id: number; display_name: string; email: string }; messages: DirectMessage[] }>(`/api/messages/with/${userId}`),
  sendMessage: (userId: number, body: string) =>
    request<DirectMessage>(`/api/messages/with/${userId}`, { method: "POST", body: { body } }),

  calendarEvents: (start: Date, end: Date) =>
    request<CalendarEvent[]>(`/api/calendar/events?${new URLSearchParams({ start: start.toISOString(), end: end.toISOString() })}`),
  liveSessions: (when: "upcoming" | "past" = "upcoming") =>
    request<{ sessions: LiveSession[]; can_host: boolean; can_broadcast: boolean }>(`/api/live-sessions?when=${when}`),
  livePeople: (q = "", kind: LiveKind = "cours") =>
    request<{ people: LivePerson[]; scope: "platform" | "organization" | "email" }>(
      `/api/live-sessions/people?q=${encodeURIComponent(q)}&kind=${kind}`
    ),
  roomJoin: (id: number) =>
    request<{ me: number; peers: RoomPeer[]; ice_servers: RTCIceServer[]; title: string; max: number }>(
      `/api/live-sessions/${id}/room/join`,
      { method: "POST" }
    ),
  roomSignal: (id: number, to: number, type: RoomSignal["type"], data: Record<string, unknown> | null) =>
    request<unknown>(`/api/live-sessions/${id}/room/signal`, { method: "POST", body: { to, type, data } }),
  roomPoll: (id: number) => request<{ messages: RoomSignal[]; peers: RoomPeer[] }>(`/api/live-sessions/${id}/room/poll`),
  roomLeave: (id: number) => request<unknown>(`/api/live-sessions/${id}/room/leave`, { method: "POST" }),
  createLiveSession: (session: LiveSessionInput) => request<LiveSession>("/api/live-sessions", { method: "POST", body: session }),
  setLiveSessionStatus: (id: number, status: "scheduled" | "cancelled") =>
    request<LiveSession>(`/api/live-sessions/${id}`, { method: "PATCH", body: { status } }),
  deleteLiveSession: (id: number) => request<unknown>(`/api/live-sessions/${id}`, { method: "DELETE" }),
  registerLiveSession: (id: number, on: boolean) =>
    request<LiveSession>(`/api/live-sessions/${id}/register`, { method: on ? "POST" : "DELETE" }),
  upcomingEvents: (limit = 5) => request<CalendarEvent[]>(`/api/calendar/upcoming?limit=${limit}`),
  createEvent: (event: CalendarEventInput) => request<CalendarEvent>("/api/calendar/events", { method: "POST", body: event }),
  deleteEvent: (id: number) => request<null>(`/api/calendar/events/${id}`, { method: "DELETE" }),

  courses: () => request<{ groups: Option[]; courses: CourseSummary[] }>("/api/courses"),
  course: (id: string) => request<CourseDetail>(`/api/courses/${encodeURIComponent(id)}`),
  lesson: (courseId: string, lessonId: string) =>
    request<Lesson>(`/api/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}`),
  startLesson: (courseId: string, lessonId: string) =>
    request<{ status: string }>(`/api/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/start`, {
      method: "POST",
    }),
  submitLesson: (courseId: string, lessonId: string, answers: Record<string, string>) =>
    request<LessonResult>(`/api/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/submit`, {
      method: "POST",
      body: { answers },
    }),

  startDiagnostic: () => request<AttemptState>("/api/diagnostic/attempts", { method: "POST" }),
  diagnosticAttempt: (attemptId: string) =>
    request<AttemptState>(`/api/diagnostic/attempts/${encodeURIComponent(attemptId)}`),
  productionDiagnostic: (attemptId: string, skill: ProductionSkill, text: string) =>
    request<AttemptState>(`/api/diagnostic/attempts/${encodeURIComponent(attemptId)}/production`, {
      method: "POST",
      body: { skill, text },
    }),
  answerDiagnostic: (attemptId: string, question_id: string, choice_id: string) =>
    request<AttemptState>(`/api/diagnostic/attempts/${encodeURIComponent(attemptId)}/answer`, {
      method: "POST",
      body: { question_id, choice_id },
    }),
};

export type ChatPayload = {
  agent_id: string;
  message: string;
  conversation_id: string | null;
  domain: string;
  audience: string;
  model: string;
};

/** POST /api/chat/stream ; appelle onDelta avec le texte cumulé. Renvoie l'événement final. */
export async function streamChat(
  payload: ChatPayload,
  handlers: { onMeta?: (meta: ChatMeta) => void; onDelta: (text: string) => void },
  signal?: AbortSignal
): Promise<ChatMeta & { reply: string }> {
  const response = await fetch("/api/chat/stream", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    // La langue du site (bouton FR / EN) décide de la langue des réponses de l'IA.
    body: JSON.stringify({ ...payload, lang: getLang() }),
    signal,
  });
  if (!response.ok || !response.body) {
    let detail: FastApiDetail;
    try {
      detail = (await response.json()).detail;
    } catch {
      /* ignore */
    }
    throw new ApiError(describeError(detail, response.status), response.status);
  }

  let text = "";
  let done: (ChatMeta & { reply: string }) | null = null;
  for await (const event of parseNdjson<ChatEvent>(response.body)) {
    if (event.type === "meta") handlers.onMeta?.(event);
    else if (event.type === "delta") {
      text += event.content;
      handlers.onDelta(text);
    } else if (event.type === "done") done = event;
    else if (event.type === "error") throw new ApiError(event.detail || "Erreur du modèle.", 503);
  }
  if (!done) throw new ApiError("Réponse interrompue.", 503);
  return done;
}
