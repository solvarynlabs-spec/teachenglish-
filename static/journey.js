/** Parcours TeachInEnglish : landing → onboarding → diagnostic → feuille de route → formation */

import { fetchDiagnostics, fetchServerProfile, getUser, loadCurrentUser, pushDiagnostic, pushProfile } from "./account.js";

const STORAGE_KEY = "teachinenglish_profile";

// Libellés des disciplines / profils (remplis depuis l’API au démarrage)
const labels = { domain: {}, audience: {} };

const DIAGNOSTIC_QUESTIONS = [
  {
    id: "q1",
    skill: "amphi",
    prompt: "Quelle formule de transition est la plus adaptée en cours magistral ?",
    choices: [
      { id: "a", text: "Having established this, let us now derive…", correct: true },
      { id: "b", text: "Anyway, let’s talk about something else.", correct: false },
      { id: "c", text: "I don’t know, maybe the next slide?", correct: false },
    ],
  },
  {
    id: "q2",
    skill: "vocab",
    prompt: "En physique, le meilleur équivalent de « dériver une équation » est :",
    choices: [
      { id: "a", text: "to invent an equation", correct: false },
      { id: "b", text: "to derive an equation", correct: true },
      { id: "c", text: "to delete an equation", correct: false },
    ],
  },
  {
    id: "q3",
    skill: "interaction",
    prompt: "Un étudiant pose une question spontanée. Réponse la plus pédagogique :",
    choices: [
      { id: "a", text: "That’s off-topic, sit down.", correct: false },
      { id: "b", text: "That’s an excellent question — let’s address it briefly.", correct: true },
      { id: "c", text: "Ask me after class only.", correct: false },
    ],
  },
  {
    id: "q4",
    skill: "recherche",
    prompt: "Pour un abstract d’article peer-reviewed, le registre attendu est :",
    choices: [
      { id: "a", text: "académique / formel et précis", correct: true },
      { id: "b", text: "familier et conversationnel", correct: false },
      { id: "c", text: "marketing et persuasif", correct: false },
    ],
  },
  {
    id: "q5",
    skill: "amphi",
    prompt: "Pour indiquer une diapositive, on dit plutôt :",
    choices: [
      { id: "a", text: "As shown on this slide…", correct: true },
      { id: "b", text: "Look at my paper here…", correct: false },
      { id: "c", text: "This thing on the wall…", correct: false },
    ],
  },
  {
    id: "q6",
    skill: "vocab",
    prompt: "« Travaux pratiques » en anglais universitaire se dit :",
    choices: [
      { id: "a", text: "practical joke", correct: false },
      { id: "b", text: "lab session / practical", correct: true },
      { id: "c", text: "home practice", correct: false },
    ],
  },
  {
    id: "q7",
    skill: "interaction",
    prompt: "Pour lancer un débat d’idées en séance :",
    choices: [
      { id: "a", text: "We will debate the implications in pairs.", correct: true },
      { id: "b", text: "Just shout your opinions.", correct: false },
      { id: "c", text: "No discussion allowed.", correct: false },
    ],
  },
  {
    id: "q8",
    skill: "recherche",
    prompt: "Lors d’une soutenance / conférence, une transition claire est :",
    choices: [
      { id: "a", text: "To summarise the contribution of this work…", correct: true },
      { id: "b", text: "That’s all, bye.", correct: false },
      { id: "c", text: "Whatever, next question.", correct: false },
    ],
  },
];

const SKILL_LABELS = {
  amphi: "Cours magistral & signposting",
  vocab: "Vocabulaire scientifique",
  interaction: "Interaction étudiants",
  recherche: "Recherche & diffusion",
};

const MODULE_MAP = {
  amphi: { agent: "enseignant", title: "Séance amphi", minutes: 12 },
  vocab: { agent: "expliquer", title: "Vocabulaire de discipline", minutes: 10 },
  interaction: { agent: "speaking", title: "Q&A orale 3D", minutes: 15 },
  recherche: { agent: "recherche", title: "Thèse & conférence", minutes: 12 },
};

let diagnosticIndex = 0;
let diagnosticAnswers = {};

export function getProfile() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
  } catch {
    return null;
  }
}

/** Champs du profil local → champs de l’API /api/me/profile (seuls ceux présents dans `patch`). */
function toServerProfile(patch) {
  const mapping = {
    name: "display_name",
    audience: "audience",
    domain: "domain",
    journeyStep: "journey_step",
    preferredAgent: "preferred_agent",
  };
  const fields = {};
  Object.entries(mapping).forEach(([local, server]) => {
    if (local in patch) fields[server] = patch[local] ?? null;
  });
  return fields;
}

function writeProfile(profile) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
}

export function saveProfile(patch) {
  const next = { ...(getProfile() || {}), ...patch, updatedAt: new Date().toISOString() };
  writeProfile(next);
  const fields = toServerProfile(patch);
  if (getUser() && Object.keys(fields).length) {
    pushProfile(fields).catch((error) => console.warn("Synchronisation du profil impossible", error));
  }
  return next;
}

export function clearProfile() {
  localStorage.removeItem(STORAGE_KEY);
}

function diagnosticFromServer(result) {
  if (!result) return undefined;
  const { id: _id, created_at: _createdAt, skill_scores: skillScores, ...rest } = result;
  return { ...rest, skillScores };
}

function diagnosticToServer(diag) {
  return {
    score: diag.score,
    cefr: diag.cefr,
    skill_scores: diag.skillScores,
    strengths: diag.strengths,
    weaknesses: diag.weaknesses,
    roadmap: diag.roadmap,
  };
}

/**
 * Après connexion : le serveur fait foi s’il a déjà un profil ou un diagnostic.
 * Sinon, le profil invité de ce navigateur est importé dans le compte.
 */
export async function syncWithAccount() {
  const user = getUser();
  if (!user) return getProfile();
  const [server, diagnostics] = await Promise.all([fetchServerProfile(), fetchDiagnostics()]);
  const local = getProfile();
  const serverHasData = Boolean(server.domain || server.audience || diagnostics.length);

  if (serverHasData) {
    const profile = {
      name: server.display_name || user.email,
      audience: server.audience || undefined,
      domain: server.domain || undefined,
      audienceLabel: labels.audience[server.audience],
      domainLabel: labels.domain[server.domain],
      journeyStep: server.journey_step || (diagnostics.length ? "roadmap" : "onboarding"),
      preferredAgent: server.preferred_agent || null,
      diagnostic: diagnosticFromServer(diagnostics[0]),
      updatedAt: server.updated_at,
    };
    writeProfile(profile);
    return profile;
  }

  if (local) {
    const fields = toServerProfile(local);
    if (!fields.display_name) delete fields.display_name;
    await pushProfile(fields);
    if (local.diagnostic) await pushDiagnostic(diagnosticToServer(local.diagnostic));
    return local;
  }
  return null;
}

export function routeToProfileStep(profile = getProfile()) {
  if (profile?.journeyStep === "train") {
    showView("train");
    window.dispatchEvent(new CustomEvent("tie:enter-train", { detail: profile }));
  } else if (profile?.journeyStep === "roadmap" && profile.diagnostic) {
    renderRoadmap(profile);
    showView("roadmap");
  } else if (profile?.journeyStep === "diagnostic") {
    diagnosticIndex = 0;
    diagnosticAnswers = {};
    renderDiagnosticQuestion();
    showView("diagnostic");
  } else if (profile?.audience && profile?.domain && !profile?.diagnostic) {
    showView("onboarding");
  } else {
    showView("landing");
  }
}

export function showView(id) {
  document.querySelectorAll("[data-view]").forEach((el) => {
    el.classList.toggle("is-active", el.dataset.view === id);
  });
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function cefrFromScore(pct) {
  if (pct >= 85) return "C1";
  if (pct >= 70) return "B2";
  if (pct >= 50) return "B1";
  return "A2+";
}

function computeDiagnostic() {
  const bySkill = { amphi: [], vocab: [], interaction: [], recherche: [] };
  let correct = 0;
  DIAGNOSTIC_QUESTIONS.forEach((q) => {
    const choiceId = diagnosticAnswers[q.id];
    const choice = q.choices.find((c) => c.id === choiceId);
    const ok = Boolean(choice?.correct);
    if (ok) correct += 1;
    bySkill[q.skill].push(ok);
  });
  const skillScores = {};
  Object.entries(bySkill).forEach(([skill, arr]) => {
    const ok = arr.filter(Boolean).length;
    skillScores[skill] = Math.round((ok / arr.length) * 100);
  });
  const pct = Math.round((correct / DIAGNOSTIC_QUESTIONS.length) * 100);
  const weaknesses = Object.entries(skillScores)
    .sort((a, b) => a[1] - b[1])
    .slice(0, 2)
    .map(([k]) => k);
  const strengths = Object.entries(skillScores)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([k]) => k);
  return {
    score: pct,
    cefr: cefrFromScore(pct),
    skillScores,
    strengths,
    weaknesses,
    roadmap: weaknesses.map((w) => MODULE_MAP[w]),
  };
}

function renderDiagnosticQuestion() {
  const q = DIAGNOSTIC_QUESTIONS[diagnosticIndex];
  const progress = document.getElementById("diag-progress");
  const prompt = document.getElementById("diag-prompt");
  const choices = document.getElementById("diag-choices");
  const meta = document.getElementById("diag-meta");
  if (!q || !prompt || !choices) return;

  progress.style.width = `${((diagnosticIndex) / DIAGNOSTIC_QUESTIONS.length) * 100}%`;
  meta.textContent = `Question ${diagnosticIndex + 1} / ${DIAGNOSTIC_QUESTIONS.length} · ~${Math.max(1, Math.ceil((DIAGNOSTIC_QUESTIONS.length - diagnosticIndex) * 1.2))} min restantes`;
  prompt.textContent = q.prompt;
  choices.innerHTML = "";
  q.choices.forEach((c) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "diag-choice";
    btn.textContent = c.text;
    btn.addEventListener("click", () => {
      diagnosticAnswers[q.id] = c.id;
      diagnosticIndex += 1;
      if (diagnosticIndex >= DIAGNOSTIC_QUESTIONS.length) {
        finishDiagnostic();
      } else {
        renderDiagnosticQuestion();
      }
    });
    choices.appendChild(btn);
  });
}

function finishDiagnostic() {
  const result = computeDiagnostic();
  const profile = saveProfile({
    diagnostic: result,
    journeyStep: "roadmap",
  });
  if (getUser()) {
    pushDiagnostic(diagnosticToServer(result)).catch((error) =>
      console.warn("Enregistrement du diagnostic impossible", error)
    );
  }
  renderRoadmap(profile);
  showView("roadmap");
}

function renderRoadmap(profile) {
  const diag = profile?.diagnostic;
  if (!diag) return;
  const cefrEl = document.getElementById("roadmap-cefr");
  const scoreEl = document.getElementById("roadmap-score");
  const strengthsEl = document.getElementById("roadmap-strengths");
  const gapsEl = document.getElementById("roadmap-gaps");
  const modulesEl = document.getElementById("roadmap-modules");
  const whoEl = document.getElementById("roadmap-who");

  if (cefrEl) cefrEl.textContent = diag.cefr;
  if (scoreEl) scoreEl.textContent = `${diag.score} %`;
  if (whoEl) {
    const role = profile.audienceLabel || profile.audience || "Profil";
    const disc = profile.domainLabel || profile.domain || "Discipline";
    whoEl.textContent = `${role} · ${disc}`;
  }
  if (strengthsEl) {
    strengthsEl.innerHTML = diag.strengths
      .map((s) => `<li>${SKILL_LABELS[s]} (${diag.skillScores[s]} %)</li>`)
      .join("");
  }
  if (gapsEl) {
    gapsEl.innerHTML = diag.weaknesses
      .map((s) => `<li>${SKILL_LABELS[s]} (${diag.skillScores[s]} %)</li>`)
      .join("");
  }
  if (modulesEl) {
    const modules = [
      ...diag.roadmap,
      MODULE_MAP.amphi,
      MODULE_MAP.vocab,
    ].filter((m, i, arr) => arr.findIndex((x) => x.agent === m.agent) === i);
    modulesEl.innerHTML = modules
      .map(
        (m, i) => `
      <article class="module-card">
        <span class="module-step">Étape ${i + 1}</span>
        <strong>${m.title}</strong>
        <p>${m.minutes} min · module court</p>
      </article>`
      )
      .join("");
  }
}

function enterTrain(preferredAgent) {
  saveProfile({ journeyStep: "train", preferredAgent: preferredAgent || null });
  showView("train");
  window.dispatchEvent(
    new CustomEvent("tie:enter-train", {
      detail: getProfile(),
    })
  );
}

function bindJourney() {
  document.getElementById("btn-start-journey")?.addEventListener("click", () => {
    showView("onboarding");
  });

  document.getElementById("btn-skip-to-train")?.addEventListener("click", () => {
    enterTrain("speaking");
  });

  document.getElementById("onboarding-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const audience = document.getElementById("ob-audience").value;
    const domain = document.getElementById("ob-domain").value;
    const audienceLabel = document.getElementById("ob-audience").selectedOptions[0]?.textContent;
    const domainLabel = document.getElementById("ob-domain").selectedOptions[0]?.textContent;
    const name = document.getElementById("ob-name").value.trim() || "Enseignant·e";
    saveProfile({
      name,
      audience,
      domain,
      audienceLabel,
      domainLabel,
      journeyStep: "diagnostic",
    });
    diagnosticIndex = 0;
    diagnosticAnswers = {};
    renderDiagnosticQuestion();
    showView("diagnostic");
  });

  document.getElementById("btn-enter-train")?.addEventListener("click", () => {
    const profile = getProfile();
    const first = profile?.diagnostic?.roadmap?.[0]?.agent || "speaking";
    enterTrain(first);
  });

  document.getElementById("btn-retake-diag")?.addEventListener("click", () => {
    diagnosticIndex = 0;
    diagnosticAnswers = {};
    renderDiagnosticQuestion();
    showView("diagnostic");
  });

  document.getElementById("btn-back-landing")?.addEventListener("click", () => showView("landing"));

  document.querySelectorAll("[data-go-landing]").forEach((btn) => {
    btn.addEventListener("click", () => showView("landing"));
  });
}

/** Remplit le formulaire de profil (disciplines, profils, nom) à partir du profil courant. */
export function fillOnboardingForm(profile = getProfile()) {
  const domainSel = document.getElementById("ob-domain");
  const audienceSel = document.getElementById("ob-audience");
  const nameInput = document.getElementById("ob-name");
  if (domainSel && profile?.domain) domainSel.value = profile.domain;
  if (audienceSel && profile?.audience) audienceSel.value = profile.audience;
  if (nameInput && profile?.name) nameInput.value = profile.name;
}

export async function bootJourney() {
  bindJourney();

  // Remplir les selects onboarding via API si dispo
  try {
    const [domRes, audRes] = await Promise.all([fetch("/api/domains"), fetch("/api/audiences")]);
    if (domRes.ok) {
      const domains = await domRes.json();
      domains.forEach((d) => (labels.domain[d.id] = d.label));
      const sel = document.getElementById("ob-domain");
      if (sel) sel.innerHTML = domains.map((d) => `<option value="${d.id}">${d.label}</option>`).join("");
    }
    if (audRes.ok) {
      const audiences = await audRes.json();
      audiences.forEach((a) => (labels.audience[a.id] = a.label));
      const sel = document.getElementById("ob-audience");
      if (sel) sel.innerHTML = audiences.map((a) => `<option value="${a.id}">${a.label}</option>`).join("");
    }
  } catch {
    /* offline: selects HTML de secours */
  }

  // Compte connecté : le profil serveur remplace / complète le profil local.
  let profile = getProfile();
  if (await loadCurrentUser()) {
    try {
      profile = await syncWithAccount();
    } catch (error) {
      console.warn("Synchronisation du compte impossible", error);
    }
  }

  fillOnboardingForm(profile);
  routeToProfileStep(profile);
}

bootJourney();
