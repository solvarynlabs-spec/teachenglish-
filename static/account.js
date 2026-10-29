/**
 * Compte utilisateur : session (cookie HttpOnly posé par le serveur), profil, diagnostics, progression.
 * Sans compte, l’application reste utilisable en mode invité (profil dans localStorage uniquement).
 */

let currentUser = null;
const listeners = new Set();

export function getUser() {
  return currentUser;
}

export function onUserChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function setUser(user) {
  currentUser = user;
  listeners.forEach((listener) => listener(user));
}

async function api(path, { method = "GET", body } = {}) {
  const response = await fetch(path, {
    method,
    credentials: "same-origin",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (response.status === 204) return null;
  let data = null;
  try {
    data = await response.json();
  } catch (_) {
    /* réponse vide */
  }
  if (!response.ok) {
    const error = new Error(describeError(data, response.status));
    error.status = response.status;
    throw error;
  }
  return data;
}

function describeError(data, status) {
  const detail = data?.detail;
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

export async function loadCurrentUser() {
  try {
    setUser(await api("/api/auth/me"));
  } catch (_) {
    setUser(null);
  }
  return currentUser;
}

export async function register(email, password, displayName) {
  const user = await api("/api/auth/register", {
    method: "POST",
    body: { email, password, display_name: displayName || "" },
  });
  setUser(user);
  return user;
}

export async function login(email, password) {
  const user = await api("/api/auth/login", { method: "POST", body: { email, password } });
  setUser(user);
  return user;
}

export async function logout() {
  try {
    await api("/api/auth/logout", { method: "POST" });
  } finally {
    setUser(null);
  }
}

export const fetchServerProfile = () => api("/api/me/profile");
export const fetchDiagnostics = () => api("/api/me/diagnostics");
export const fetchProgress = () => api("/api/me/progress");

export function pushProfile(fields) {
  if (!currentUser) return Promise.resolve(null);
  return api("/api/me/profile", { method: "PUT", body: fields });
}

export function pushDiagnostic(result) {
  if (!currentUser) return Promise.resolve(null);
  return api("/api/me/diagnostics", { method: "POST", body: result });
}
