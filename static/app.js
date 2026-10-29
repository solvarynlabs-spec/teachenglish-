import {
  setAvatarSpeaking,
  showAvatarStage,
  startLipSync,
  stopLipSync,
  updateLipSyncWord,
} from "./avatar3d.js";
import { getProfile } from "./journey.js";
import { escapeHtml, renderMarkdown, stripMarkdown } from "./markdown.js";

const DEFAULT_MODEL = "qwen2.5:7b";

const agentIcons = {
  speaking: "♫",
  expliquer: "◉",
  comparer: "⇔",
  traduire: "⇄",
  quiz: "?",
  corpus: "¶",
  progression: "↗",
  fiche: "▣",
  enseignant: "▤",
  prononciation: "♪",
  nlp: "λ",
  recherche: "◎",
};

const prompts = {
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

let agents = [];
let selectedAgent = null;
let conversationId = null;
let speechEnabled = true;
let avatarReady = false;

// Avatar Sketchfab visible immédiatement
{
  const stage = document.getElementById("avatar-stage");
  if (stage) {
    showAvatarStage(stage);
    avatarReady = true;
  }
}

const agentList = document.getElementById("agent-list");
const chatWindow = document.getElementById("chat-window");
const chatForm = document.getElementById("chat-form");
const input = document.getElementById("message-input");
const sendButton = document.getElementById("send-button");
const errorMessage = document.getElementById("error-message");
const domainSelect = document.getElementById("domain-select");
const audienceSelect = document.getElementById("audience-select");
const modelSelect = document.getElementById("model-select");
const avatarStage = document.getElementById("avatar-stage");
const avatarStatus = document.getElementById("avatar-status");
const micButton = document.getElementById("mute-speech");
const soundToggleBtn = document.getElementById("sound-toggle");
const micLabel = document.getElementById("mic-label");
const speechBubble = document.getElementById("speech-bubble");
const pageTitle = document.getElementById("page-title");
const termsList = document.getElementById("terms-list");
const termSearch = document.getElementById("term-search");
const termsDomainLabel = document.getElementById("terms-domain-label");
const termsGoal = document.getElementById("terms-goal");

let currentTerms = [];

function setSpeakingUi(active) {
  setAvatarSpeaking(active);
  if (!active) stopLipSync();
}

async function loadTerms(query = "") {
  const domain = domainSelect.value || "pedagogie";
  const params = new URLSearchParams({ domain });
  if (query.trim()) params.set("q", query.trim());
  try {
    const response = await fetch(`/api/terms?${params}`);
    if (!response.ok) throw new Error("terms");
    const data = await response.json();
    currentTerms = data.terms || [];
    if (termsDomainLabel) {
      termsDomainLabel.textContent = `${data.domain_label} · ${data.count} termes`;
    }
    if (termsGoal) {
      termsGoal.textContent = `Maîtriser les ${data.count} termes « ${data.domain_label} »`;
    }
    renderTerms(currentTerms);
  } catch (_) {
    if (termsList) {
      termsList.innerHTML = `<p class="rail-hint">Impossible de charger le glossaire.</p>`;
    }
  }
}

function renderTerms(terms) {
  if (!termsList) return;
  if (!terms.length) {
    termsList.innerHTML = `<p class="rail-hint">Aucun terme trouvé.</p>`;
    return;
  }
  termsList.innerHTML = "";
  terms.forEach((term) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "term-card";
    button.innerHTML = `<strong>${escapeHtml(term.fr)} <em>↔ ${escapeHtml(term.en)}</em></strong>
      <small>${escapeHtml(term.definition_fr)}</small>`;
    button.addEventListener("click", () => useTerm(term));
    termsList.appendChild(button);
  });
}

function useTerm(term) {
  if (!selectedAgent) return;
  const promptsByAgent = {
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
  input.value = promptsByAgent[selectedAgent.id] || `Travaille le terme « ${term.fr} » / “${term.en}”.`;
  input.focus();
}

async function init() {
  try {
    const [agentResponse, healthResponse, domainsResponse, audiencesResponse, modelsResponse] =
      await Promise.all([
        fetch("/api/agents"),
        fetch("/api/health"),
        fetch("/api/domains"),
        fetch("/api/audiences"),
        fetch("/api/models"),
      ]);
    if (!agentResponse.ok) throw new Error("Impossible de charger les agents.");
    agents = await agentResponse.json();
    renderAgents();

    const profile = getProfile();
    const preferredDomain = profile?.domain || "pedagogie";
    const preferredAudience = profile?.audience || "professeur";
    if (domainsResponse.ok) fillSelect(domainSelect, await domainsResponse.json(), preferredDomain);
    if (audiencesResponse.ok) fillSelect(audienceSelect, await audiencesResponse.json(), preferredAudience);
    const label = document.getElementById("train-profile-label");
    if (label && profile?.name) label.textContent = profile.name;

    if (modelsResponse.ok) {
      const modelsData = await modelsResponse.json();
      fillSelect(modelSelect, modelsData.models || [], modelsData.default || DEFAULT_MODEL);
      if (!(modelsData.models || []).length) {
        fillSelect(modelSelect, [{ id: DEFAULT_MODEL, label: DEFAULT_MODEL }], DEFAULT_MODEL);
      }
    } else {
      fillSelect(modelSelect, [{ id: DEFAULT_MODEL, label: DEFAULT_MODEL }], DEFAULT_MODEL);
    }

    if (healthResponse.ok) {
      const health = await healthResponse.json();
      const dot = document.querySelector(".status-dot");
      const title = document.getElementById("status-title");
      const subtitle = document.getElementById("status-subtitle");
      if (health.ollama === "reachable" && health.model_available) {
        dot.classList.add("ok");
        title.textContent = "Ollama connecté";
        subtitle.textContent = modelSelect?.value || health.configured_model;
      } else {
        title.textContent = "Ollama à vérifier";
        subtitle.textContent = health.model_available ? "Connexion OK" : "Modèle / Ollama manquant";
      }
    }
    const preferredAgent = getProfile()?.preferredAgent;
    if (agents.length) {
      const startId =
        preferredAgent && agents.some((a) => a.id === preferredAgent)
          ? preferredAgent
          : agents[0].id;
      selectAgent(startId);
    }
    await loadTerms();
  } catch (error) {
    console.error(error);
    document.getElementById("status-title").textContent = "Backend indisponible";
    document.getElementById("status-subtitle").textContent = "Démarrez le serveur FastAPI";
    showError("Connexion au backend impossible. Vérifiez que le serveur tourne, puis rechargez.");
    // Même en cas d’erreur partielle, tenter agents / termes déjà reçus
    try {
      if (agents.length) renderAgents();
      await loadTerms();
      showAvatarStage(avatarStage);
    } catch (_) {
      /* ignore */
    }
  }
}

function fillSelect(select, items, preferredId) {
  select.innerHTML = "";
  items.forEach((item) => {
    const option = document.createElement("option");
    option.value = item.id;
    option.textContent = item.label;
    select.appendChild(option);
  });
  if (items.some((item) => item.id === preferredId)) select.value = preferredId;
}

function renderAgents() {
  agentList.innerHTML = "";
  agents.forEach((agent) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "agent-button";
    button.dataset.agentId = agent.id;
    button.innerHTML = `<span class="agent-icon">${agentIcons[agent.id] || "✦"}</span>
      <span class="agent-name">${escapeHtml(agent.name)}<small>${escapeHtml(agent.description)}</small></span>`;
    button.addEventListener("click", () => selectAgent(agent.id));
    agentList.appendChild(button);
  });
}

function selectAgent(agentId) {
  selectedAgent = agents.find((agent) => agent.id === agentId);
  if (!selectedAgent) return;
  conversationId = null;
  stopSpeech();
  stopListening();
  document.querySelectorAll(".agent-button").forEach((button) => {
    button.classList.toggle("active", button.dataset.agentId === agentId);
  });
  document.getElementById("agent-heading").textContent = selectedAgent.name;

  if (!avatarReady) {
    showAvatarStage(avatarStage);
    avatarReady = true;
  } else {
    avatarStage.hidden = false;
    document.body.classList.add("speaking-mode");
  }

  if (selectedAgent.id === "speaking") {
    pageTitle.innerHTML = "<span>Speaking</span> <em>3D</em>";
    document.getElementById("agent-description").innerHTML =
      "votre coach d’anglais en 3D vous écoute<br>vous aide à progresser, naturellement.";
    input.placeholder = "Écrivez ou dictez votre réponse en anglais…";
    speechBubble.textContent = "Great! Let’s practise your English together!";
  } else {
    pageTitle.innerHTML = `<span>${escapeHtml(selectedAgent.name)}</span>`;
    document.getElementById("agent-description").textContent = selectedAgent.description;
    input.placeholder = "Écrivez votre message…";
    speechBubble.textContent = selectedAgent.description;
  }

  avatarStatus.textContent = "Coach prêt · English";
  syncMicUi();
  renderEmptyState();
  errorMessage.textContent = "";
}

function renderEmptyState() {
  chatWindow.innerHTML = `<div class="empty-state" id="empty-state">
    <h3>Prêt quand vous l’êtes</h3>
    <p>Choisissez une suggestion ou écrivez votre message.</p>
    <div class="suggestions" id="suggestions"></div></div>`;
  const container = document.getElementById("suggestions");
  (prompts[selectedAgent.id] || []).forEach((prompt) => {
    const button = document.createElement("button");
    button.className = "suggestion";
    button.type = "button";
    button.textContent = prompt;
    button.addEventListener("click", () => {
      input.value = prompt;
      input.focus();
    });
    container.appendChild(button);
  });
}

function setMessageContent(bubble, content, { markdown = false } = {}) {
  const body = bubble.querySelector(".message-body");
  if (markdown) {
    body.innerHTML = renderMarkdown(content);
  } else {
    body.textContent = content;
  }
  chatWindow.scrollTop = chatWindow.scrollHeight;
}

function addMessage(role, content, label, { markdown = false } = {}) {
  const empty = document.getElementById("empty-state");
  if (empty) empty.remove();
  const bubble = document.createElement("div");
  bubble.className = `message ${role}`;
  const labelNode = document.createElement("span");
  labelNode.className = "message-label";
  labelNode.textContent = label;
  const contentNode = document.createElement("div");
  contentNode.className = "message-body";
  bubble.append(labelNode, contentNode);
  chatWindow.appendChild(bubble);
  setMessageContent(bubble, content, { markdown });
  return bubble;
}

function showError(message) {
  errorMessage.textContent = message;
}

function resetConversationOnContextChange() {
  conversationId = null;
}

function shortPreview(text) {
  const clean = stripMarkdown(text).replace(/\s+/g, " ").trim();
  return clean.length > 120 ? `${clean.slice(0, 117)}…` : clean;
}

/* ---------- Synthèse vocale (réponses du coach) ---------- */

function stopSpeech() {
  if (window.speechSynthesis) window.speechSynthesis.cancel();
  setSpeakingUi(false);
  if (avatarStatus) avatarStatus.textContent = "Coach prêt · English";
}

function pickEnglishVoice() {
  const voices = window.speechSynthesis?.getVoices?.() || [];
  return (
    voices.find((v) => /^en(-|_)/i.test(v.lang) && /US|GB|UK|AU/i.test(v.lang)) ||
    voices.find((v) => /^en/i.test(v.lang)) ||
    null
  );
}

function speakEnglish(text) {
  if (!speechEnabled || !window.speechSynthesis || selectedAgent?.id !== "speaking") return;
  const clean = stripMarkdown(text).replace(/\s+/g, " ").trim();
  if (!clean) return;

  if (window.speechSynthesis) window.speechSynthesis.cancel();
  setSpeakingUi(false);
  stopLipSync();

  window.setTimeout(() => {
    const rate = 0.9;
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = "en-US";
    const voice = pickEnglishVoice();
    if (voice) utterance.voice = voice;
    utterance.rate = rate;
    utterance.pitch = 1;

    utterance.onboundary = (event) => {
      if (event.name && event.name !== "word") return;
      const word = clean.substr(event.charIndex, event.charLength || 10);
      updateLipSyncWord(word);
    };

    utterance.onstart = () => {
      setSpeakingUi(true);
      startLipSync(clean, rate);
      avatarStatus.textContent = "Speaking · English";
      speechBubble.textContent = shortPreview(clean);
    };
    utterance.onend = () => {
      setSpeakingUi(false);
      stopLipSync();
      avatarStatus.textContent = "Coach prêt · English";
    };
    utterance.onerror = () => {
      setSpeakingUi(false);
      stopLipSync();
      avatarStatus.textContent = "Voix indisponible";
    };
    window.speechSynthesis.speak(utterance);
  }, 80);
}

if (window.speechSynthesis) {
  window.speechSynthesis.onvoiceschanged = () => pickEnglishVoice();
}

function syncSoundUi() {
  if (soundToggleBtn) {
    soundToggleBtn.textContent = speechEnabled ? "Son : ON" : "Son : OFF";
    soundToggleBtn.setAttribute("aria-pressed", String(speechEnabled));
  }
}

function toggleSound() {
  speechEnabled = !speechEnabled;
  syncSoundUi();
  if (!speechEnabled) stopSpeech();
}

soundToggleBtn?.addEventListener("click", toggleSound);
syncSoundUi();

/* ---------- Dictée vocale (micro → zone de saisie) ---------- */

const SpeechRecognitionImpl = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
let listening = false;
let dictationBase = "";

function recognitionLang() {
  // Le coach oral travaille en anglais ; les autres agents acceptent aussi le français.
  return selectedAgent?.id === "speaking" ? "en-US" : "fr-FR";
}

function syncMicUi() {
  if (!micButton) return;
  micButton.classList.toggle("is-listening", listening);
  micButton.classList.toggle("off", !SpeechRecognitionImpl);
  micButton.disabled = !SpeechRecognitionImpl;
  micButton.setAttribute("aria-pressed", String(listening));
  if (!SpeechRecognitionImpl) {
    micButton.title = "Dictée vocale non disponible dans ce navigateur (essayez Chrome ou Edge)";
    if (micLabel) micLabel.textContent = "Dictée indisponible";
    return;
  }
  micButton.title = listening ? "Arrêter la dictée" : "Dicter votre message";
  if (micLabel) {
    const langLabel = recognitionLang() === "en-US" ? "EN" : "FR";
    micLabel.textContent = listening ? `Écoute en cours… (${langLabel})` : `Cliquer pour dicter (${langLabel})`;
  }
}

function startListening() {
  if (!SpeechRecognitionImpl || listening) return;
  stopSpeech();
  recognition = new SpeechRecognitionImpl();
  recognition.lang = recognitionLang();
  recognition.interimResults = true;
  recognition.continuous = false;
  dictationBase = input.value.trim() ? `${input.value.trim()} ` : "";

  recognition.onresult = (event) => {
    let transcript = "";
    for (let i = 0; i < event.results.length; i += 1) {
      transcript += event.results[i][0].transcript;
    }
    input.value = dictationBase + transcript.trim();
  };
  recognition.onerror = (event) => {
    if (event.error === "not-allowed" || event.error === "service-not-allowed") {
      showError("Accès au micro refusé. Autorisez le micro dans le navigateur pour dicter.");
    } else if (event.error !== "no-speech" && event.error !== "aborted") {
      showError(`Dictée interrompue (${event.error}).`);
    }
  };
  recognition.onend = () => {
    listening = false;
    recognition = null;
    syncMicUi();
    input.focus();
  };

  try {
    recognition.start();
    listening = true;
    errorMessage.textContent = "";
  } catch (_) {
    listening = false;
  }
  syncMicUi();
}

function stopListening() {
  if (recognition) recognition.stop();
}

micButton?.addEventListener("click", () => (listening ? stopListening() : startListening()));
syncMicUi();

/* ---------- Raccourcis du coach (Écoute / Analyse / Correction / Conseils) ---------- */

document.querySelectorAll(".feature-chip[data-action]").forEach((chip) => {
  chip.addEventListener("click", () => {
    if (chip.dataset.action === "listen") {
      startListening();
      return;
    }
    input.value = chip.dataset.prompt || "";
    input.focus();
  });
});

/* ---------- Contexte (discipline, profil, modèle) ---------- */

domainSelect.addEventListener("change", () => {
  resetConversationOnContextChange();
  if (termSearch) termSearch.value = "";
  loadTerms();
});
audienceSelect.addEventListener("change", resetConversationOnContextChange);

let appReady = Promise.resolve();

window.addEventListener("tie:enter-train", async (event) => {
  // Attendre que les listes (agents, disciplines, profils) soient chargées.
  await appReady;
  const profile = event.detail || getProfile();
  if (!profile) return;
  if (profile.domain && domainSelect && domainSelect.value !== profile.domain) {
    domainSelect.value = profile.domain;
    loadTerms();
  }
  if (profile.audience && audienceSelect) audienceSelect.value = profile.audience;
  const label = document.getElementById("train-profile-label");
  if (label) label.textContent = profile.name || profile.audienceLabel || "TeachInEnglish";
  if (profile.preferredAgent && profile.preferredAgent !== selectedAgent?.id) {
    selectAgent(profile.preferredAgent);
  }
  resetConversationOnContextChange();
});
modelSelect?.addEventListener("change", () => {
  resetConversationOnContextChange();
  const subtitle = document.getElementById("status-subtitle");
  if (subtitle) subtitle.textContent = modelSelect.value;
});

let termSearchTimer = null;
termSearch?.addEventListener("input", () => {
  window.clearTimeout(termSearchTimer);
  termSearchTimer = window.setTimeout(() => loadTerms(termSearch.value), 180);
});

/* ---------- Envoi du message (réponse en streaming) ---------- */

async function readError(response) {
  try {
    const data = await response.json();
    return typeof data.detail === "string" ? data.detail : "La requête a échoué.";
  } catch (_) {
    return "La requête a échoué.";
  }
}

async function streamChat(payload, onDelta) {
  const response = await fetch("/api/chat/stream", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error(await readError(response));

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let reply = "";
  let done = null;

  const handleLine = (line) => {
    if (!line.trim()) return;
    const event = JSON.parse(line);
    if (event.type === "meta") conversationId = event.conversation_id;
    if (event.type === "delta") {
      reply += event.content;
      onDelta(reply);
    }
    if (event.type === "done") done = event;
    if (event.type === "error") throw new Error(event.detail || "Erreur du modèle.");
  };

  while (true) {
    const { value, done: finished } = await reader.read();
    if (finished) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop();
    lines.forEach(handleLine);
  }
  handleLine(buffer + decoder.decode());
  if (!done) throw new Error("Réponse interrompue.");
  return done;
}

chatForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const message = input.value.trim();
  if (!message || !selectedAgent) return;

  errorMessage.textContent = "";
  stopSpeech();
  stopListening();
  addMessage("user", message, "VOUS");
  input.value = "";
  sendButton.disabled = true;
  sendButton.querySelector("span").textContent = "…";
  const agentAtSend = selectedAgent;
  const loadingBubble = addMessage("assistant", "Réflexion…", agentAtSend.name);
  loadingBubble.classList.add("is-pending");

  try {
    const data = await streamChat(
      {
        agent_id: agentAtSend.id,
        message,
        conversation_id: conversationId,
        domain: domainSelect.value || "pedagogie",
        audience: audienceSelect.value || "professeur",
        model: modelSelect?.value || DEFAULT_MODEL,
      },
      (partial) => {
        loadingBubble.classList.remove("is-pending");
        setMessageContent(loadingBubble, partial, { markdown: true });
      }
    );
    conversationId = data.conversation_id;
    loadingBubble.classList.remove("is-pending");
    setMessageContent(loadingBubble, data.reply, { markdown: true });
    if (agentAtSend.id === "speaking") speakEnglish(data.reply);
    else speechBubble.textContent = shortPreview(data.reply);
  } catch (error) {
    loadingBubble.classList.remove("is-pending");
    setMessageContent(loadingBubble, "Impossible de générer une réponse.");
    showError(error.message || "Erreur inattendue.");
  } finally {
    sendButton.disabled = false;
    sendButton.querySelector("span").textContent = "Envoyer";
    input.focus();
  }
});

document.getElementById("new-chat").addEventListener("click", () => {
  conversationId = null;
  stopSpeech();
  stopListening();
  renderEmptyState();
  errorMessage.textContent = "";
  input.value = "";
  input.focus();
});

appReady = init();
