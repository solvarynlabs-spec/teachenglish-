import type {
  Agent,
  AttemptState,
  ChatEvent,
  ChatMeta,
  DiagnosticResult,
  Health,
  Option,
  Progress,
  ServerProfile,
  Term,
  User,
} from "../types";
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

  me: () => request<User>("/api/auth/me"),
  register: (email: string, password: string, display_name: string) =>
    request<User>("/api/auth/register", { method: "POST", body: { email, password, display_name } }),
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
      },
    }),
  progress: () => request<Progress>("/api/me/progress"),

  startDiagnostic: () => request<AttemptState>("/api/diagnostic/attempts", { method: "POST" }),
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
    body: JSON.stringify(payload),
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
