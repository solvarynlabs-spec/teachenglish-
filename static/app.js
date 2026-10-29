import {
  setAvatarSpeaking,
  showAvatarStage,
  startLipSync,
  stopLipSync,
  updateLipSyncWord,
} from "./avatar3d.js";
import { getProfile } from "./journey.js";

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
    "Let's practise the term “protocol” in English.",
    "Ask me one speaking question about my domain.",
    "Correct my English after each answer.",
  ],
  expliquer: [
    "Explique le terme « algorithme » en informatique.",
    "Quelle est la définition spécialisée de « prescription » en santé ?",
    "Donne la nuance entre sens courant et sens technique.",
  ],
  comparer: [
    "Compare « efficience » et « efficacité ».",
    "Quelle différence entre « responsabilité » et « obligation » en droit ?",
    "Faux amis FR/EN autour de « actual » / « actuel ».",
  ],
  traduire: [
    "Quel équivalent EN pour « cahier des charges » ?",
    "Traduis « leverage » en finance, avec nuances.",
    "Y a-t-il un équivalent exact de « privacy » en français ?",
  ],
  quiz: [
    "Lance un quiz de 5 questions sur mon domaine.",
    "Teste-moi en FR → EN sur 3 termes.",
    "Fais un exercice à trous avec feedback.",
  ],
  corpus: [
    "Montre 3 exemples d’usage de « protocole ».",
    "Quelles collocations typiques avec « risque » en finance ?",
    "Illustre « feedback » en contexte pédagogique.",
  ],
  progression: [
    "Voici mes scores : quiz 60 %, traduction 80 %. Que réviser ?",
    "Propose une mini-liste de 10 termes à revoir.",
    "Je suis enseignant : structure une séance de 30 min.",
  ],
  fiche: [
    "Fais une fiche de révision pour « protocole » / protocol.",
    "Crée 3 fiches sur mon domaine.",
    "Fiche courte : définition, exemple, piège, mini-exercice.",
  ],
  enseignant: [
    "Prépare une séance de 30 min sur la terminologie de mon domaine.",
    "Donne une liste de 8 termes FR ↔ EN avec activité.",
    "Propose une mini-évaluation de fin de séance.",
  ],
  prononciation: [
    "Comment prononcer « algorithm » ?",
    "Donne la phonétique approximative de 5 termes du domaine.",
    "Corrige ma prononciation de « liability ».",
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
const muteSpeechBtn = document.getElementById("mute-speech");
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
  const domain = domainSelect.value || "general";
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
      fillSelect(modelSelect, modelsData.models || [], modelsData.default || "qwen2.5:7b");
      if (!(modelsData.models || []).length) {
        fillSelect(modelSelect, [{ id: "qwen2.5:7b", label: "qwen2.5:7b" }], "qwen2.5:7b");
      }
    } else {
      fillSelect(modelSelect, [{ id: "qwen2.5:7b", label: "qwen2.5:7b" }], "qwen2.5:7b");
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
    input.placeholder = "Écrivez votre réponse en anglais…";
    speechBubble.textContent = "Great! Let’s practise your English together!";
  } else {
    pageTitle.innerHTML = `<span>${escapeHtml(selectedAgent.name)}</span>`;
    document.getElementById("agent-description").textContent = selectedAgent.description;
    input.placeholder = "Écrivez votre message…";
    speechBubble.textContent = selectedAgent.description;
  }

  avatarStatus.textContent = "Coach prêt · English";
  if (micLabel) micLabel.textContent = speechEnabled ? "Prêt à écouter…" : "Son coupé";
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

function addMessage(role, content, label) {
  const empty = document.getElementById("empty-state");
  if (empty) empty.remove();
  const bubble = document.createElement("div");
  bubble.className = `message ${role}`;
  const labelNode = document.createElement("span");
  labelNode.className = "message-label";
  labelNode.textContent = label;
  const contentNode = document.createElement("div");
  contentNode.textContent = content;
  bubble.append(labelNode, contentNode);
  chatWindow.appendChild(bubble);
  chatWindow.scrollTop = chatWindow.scrollHeight;
  return bubble;
}

function showError(message) {
  errorMessage.textContent = message;
}

function resetConversationOnContextChange() {
  conversationId = null;
}

function stopSpeech() {
  if (window.speechSynthesis) window.speechSynthesis.cancel();
  setSpeakingUi(false);
  if (avatarStatus) avatarStatus.textContent = "Coach prêt · English";
  if (micLabel && speechEnabled) micLabel.textContent = "Prêt à écouter…";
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
  const clean = String(text || "").replace(/\s+/g, " ").trim();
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
      if (micLabel) micLabel.textContent = "Écoute en cours…";
      speechBubble.textContent = clean.length > 120 ? `${clean.slice(0, 117)}…` : clean;
    };
    utterance.onend = () => {
      setSpeakingUi(false);
      stopLipSync();
      avatarStatus.textContent = "Coach prêt · English";
      if (micLabel) micLabel.textContent = "Prêt à écouter…";
    };
    utterance.onerror = () => {
      setSpeakingUi(false);
      stopLipSync();
      avatarStatus.textContent = "Voix indisponible";
      if (micLabel) micLabel.textContent = "Erreur voix";
    };
    window.speechSynthesis.speak(utterance);
  }, 80);
}

if (window.speechSynthesis) {
  window.speechSynthesis.onvoiceschanged = () => pickEnglishVoice();
}

function syncSoundUi() {
  muteSpeechBtn?.classList.toggle("off", !speechEnabled);
  if (soundToggleBtn) soundToggleBtn.textContent = speechEnabled ? "Son : ON" : "Son : OFF";
  if (micLabel) micLabel.textContent = speechEnabled ? "Prêt à écouter…" : "Son coupé";
}

function toggleSound() {
  speechEnabled = !speechEnabled;
  syncSoundUi();
  if (!speechEnabled) stopSpeech();
}

muteSpeechBtn?.addEventListener("click", toggleSound);
soundToggleBtn?.addEventListener("click", toggleSound);
syncSoundUi();

domainSelect.addEventListener("change", () => {
  resetConversationOnContextChange();
  if (termSearch) termSearch.value = "";
  loadTerms();
});
audienceSelect.addEventListener("change", resetConversationOnContextChange);

window.addEventListener("tie:enter-train", (event) => {
  const profile = event.detail || getProfile();
  if (!profile) return;
  if (profile.domain && domainSelect) {
    domainSelect.value = profile.domain;
    loadTerms();
  }
  if (profile.audience && audienceSelect) audienceSelect.value = profile.audience;
  const label = document.getElementById("train-profile-label");
  if (label) label.textContent = profile.name || profile.audienceLabel || "TeachInEnglish";
  if (profile.preferredAgent) selectAgent(profile.preferredAgent);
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

chatForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const message = input.value.trim();
  if (!message || !selectedAgent) return;

  errorMessage.textContent = "";
  stopSpeech();
  addMessage("user", message, "VOUS");
  input.value = "";
  sendButton.disabled = true;
  sendButton.querySelector("span").textContent = "…";
  const loadingBubble = addMessage("assistant", "Réflexion…", selectedAgent.name);

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        agent_id: selectedAgent.id,
        message,
        conversation_id: conversationId,
        domain: domainSelect.value || "pedagogie",
        audience: audienceSelect.value || "professeur",
        model: modelSelect?.value || "qwen2.5:7b",
      }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.detail || "La requête a échoué.");
    conversationId = data.conversation_id;
    loadingBubble.lastChild.textContent = data.reply;
    chatWindow.scrollTop = chatWindow.scrollHeight;
    if (selectedAgent.id === "speaking") speakEnglish(data.reply);
    else speechBubble.textContent = data.reply.length > 120 ? `${data.reply.slice(0, 117)}…` : data.reply;
  } catch (error) {
    loadingBubble.lastChild.textContent = "Impossible de générer une réponse.";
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
  renderEmptyState();
  errorMessage.textContent = "";
  input.value = "";
  input.focus();
});

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) =>
    ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[char])
  );
}

init();
