/** Fenêtre « Mon compte » : connexion, inscription, progression, déconnexion. */

import { fetchProgress, getUser, login, logout, onUserChange, register } from "./account.js";
import { clearProfile, fillOnboardingForm, getProfile, routeToProfileStep, syncWithAccount } from "./journey.js";
import { escapeHtml } from "./markdown.js";

const dialog = document.getElementById("account-dialog");
const guestPanel = document.getElementById("account-guest");
const memberPanel = document.getElementById("account-member");
const errorBox = document.getElementById("account-error");
const loginForm = document.getElementById("login-form");
const registerForm = document.getElementById("register-form");

let agentNames = null;

function initials(name) {
  const parts = String(name || "").replace(/^(dr|pr|prof)\.?\s+/i, "").trim().split(/\s+/);
  const letters = parts.filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase());
  return letters.join("") || "TI";
}

function renderUserChrome(user) {
  document.querySelectorAll("[data-account-label]").forEach((el) => {
    el.textContent = user ? "Mon compte" : "Se connecter";
  });
  const name = user ? user.display_name || user.email : getProfile()?.name;
  const label = document.getElementById("train-profile-label");
  if (label) label.textContent = name || "Invité";
  const badge = document.getElementById("account-initials");
  if (badge) badge.textContent = user ? initials(name) : "TI";
}

function showTab(tab) {
  document.querySelectorAll("[data-account-tab]").forEach((button) => {
    const active = button.dataset.accountTab === tab;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-selected", String(active));
  });
  document.querySelectorAll("[data-account-panel]").forEach((panel) => {
    panel.hidden = panel.dataset.accountPanel !== tab;
  });
  errorBox.textContent = "";
  const firstInput = document.querySelector(`[data-account-panel="${tab}"] input`);
  firstInput?.focus();
}

async function loadAgentNames() {
  if (agentNames) return agentNames;
  try {
    const response = await fetch("/api/agents");
    agentNames = Object.fromEntries((await response.json()).map((a) => [a.id, a.name]));
  } catch (_) {
    agentNames = {};
  }
  return agentNames;
}

function formatDate(value) {
  if (!value) return "—";
  // Les dates SQLite arrivent sans fuseau : elles sont en UTC.
  const iso = /[zZ]|[+-]\d\d:?\d\d$/.test(value) ? value : `${value}Z`;
  return new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
}

async function renderProgress() {
  const container = document.getElementById("account-progress");
  container.innerHTML = `<p class="muted">Chargement…</p>`;
  try {
    const [progress, names] = await Promise.all([fetchProgress(), loadAgentNames()]);
    const latest = progress.latest_diagnostic;
    const topAgents = Object.entries(progress.messages_by_agent)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([id, count]) => `<li>${escapeHtml(names[id] || id)} <span>${count}</span></li>`)
      .join("");
    const stat = (value, label) =>
      `<div class="progress-stat"><strong>${escapeHtml(String(value))}</strong><span>${label}</span></div>`;

    container.innerHTML = `
      ${stat(progress.total_messages, "messages envoyés")}
      ${stat(progress.conversations, "conversations")}
      ${stat(progress.active_days, "jours actifs")}
      ${stat(latest ? `${latest.cefr} · ${latest.score} %` : "—", "dernier diagnostic")}
      ${stat(progress.best_score != null ? `${progress.best_score} %` : "—", "meilleur score")}
      ${stat(formatDate(progress.last_activity), "dernière activité")}
      ${topAgents ? `<div class="progress-agents"><span>Modules les plus pratiqués</span><ul>${topAgents}</ul></div>` : ""}`;
  } catch (error) {
    container.innerHTML = `<p class="muted">${escapeHtml(error.message || "Progression indisponible.")}</p>`;
  }
}

function openDialog() {
  const user = getUser();
  guestPanel.hidden = Boolean(user);
  memberPanel.hidden = !user;
  errorBox.textContent = "";
  if (user) {
    document.getElementById("account-email").textContent =
      user.display_name ? `${user.display_name} · ${user.email}` : user.email;
    renderProgress();
  }
  if (!dialog.open) dialog.showModal();
  if (!user) showTab("login");
}

async function afterSignIn() {
  const profile = await syncWithAccount();
  fillOnboardingForm(profile);
  dialog.close();
  routeToProfileStep(profile);
}

async function submitForm(form, action) {
  const button = form.querySelector('button[type="submit"]');
  const data = Object.fromEntries(new FormData(form));
  errorBox.textContent = "";
  button.disabled = true;
  try {
    await action(data);
    form.reset();
    await afterSignIn();
  } catch (error) {
    errorBox.textContent = error.message || "Erreur inattendue.";
  } finally {
    button.disabled = false;
  }
}

loginForm.addEventListener("submit", (event) => {
  event.preventDefault();
  submitForm(loginForm, (data) => login(data.email, data.password));
});

registerForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const localName = getProfile()?.name;
  submitForm(registerForm, (data) => register(data.email, data.password, data.display_name || localName || ""));
});

document.getElementById("btn-logout").addEventListener("click", async () => {
  try {
    await logout();
  } finally {
    // Appareil partagé : ne pas laisser le profil du compte dans ce navigateur.
    clearProfile();
    dialog.close();
    routeToProfileStep(null);
  }
});

document.querySelectorAll("[data-account-tab]").forEach((button) => {
  button.addEventListener("click", () => showTab(button.dataset.accountTab));
});
document.querySelectorAll("[data-account-open]").forEach((button) => button.addEventListener("click", openDialog));
document.querySelector("[data-account-close]").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close(); // clic sur le fond
});

onUserChange(renderUserChrome);
window.addEventListener("tie:enter-train", () => renderUserChrome(getUser()));
renderUserChrome(getUser());
