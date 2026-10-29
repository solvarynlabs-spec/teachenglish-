/**
 * Avatar Sketchfab Animated Face + lip-sync (play/seek/speed).
 * Fallback embed si l’API ne charge pas → l’avatar reste toujours visible.
 */

const MODEL_UID = "a57405b64c154f88a7e644abca8cf19b";
const SKETCHFAB_API_URL = "https://static.sketchfab.com/api/sketchfab-viewer-1.12.1.js";
const EMBED_URL =
  `https://sketchfab.com/models/${MODEL_UID}/embed?autostart=1&ui_theme=dark&transparent=1` +
  `&ui_infos=0&ui_controls=0&ui_stop=0&ui_watermark=0&ui_animations=0&dnt=1`;

let sketchfabApi = null;
let initPromise = null;
let animationUid = null;
let speaking = false;
let animDuration = 2.5;
let usingApi = false;

let speechText = "";
let speechStartedAt = 0;
let speechRate = 0.9;
let lipSyncTimer = null;
let currentOpen = 0;

const OPEN_BY_CHAR = {
  a: 0.95, e: 0.55, i: 0.35, o: 0.8, u: 0.5, y: 0.35,
  m: 0.05, b: 0.06, p: 0.05, f: 0.2, v: 0.22,
  l: 0.4, r: 0.38, s: 0.25, z: 0.25, t: 0.28, d: 0.3, n: 0.28,
};

function safe(fn) {
  try {
    fn();
  } catch (_) {
    /* ignore */
  }
}

function opennessForChar(ch) {
  const c = String(ch || "").toLowerCase();
  if (!c || /[\s.,!?;:'"-]/.test(c)) return 0.04;
  return OPEN_BY_CHAR[c] ?? 0.22;
}

function getIframe() {
  return document.getElementById("avatar-sketchfab");
}

function showEmbedFallback() {
  const iframe = getIframe();
  if (!iframe) return;
  if (!iframe.src || iframe.src === "about:blank" || iframe.src.endsWith("/")) {
    iframe.src = EMBED_URL;
  } else if (!iframe.src.includes("sketchfab.com/models/")) {
    iframe.src = EMBED_URL;
  }
}

function loadSketchfabScript() {
  if (window.Sketchfab) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${SKETCHFAB_API_URL}"]`);
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () => reject(new Error("sketchfab script")));
      if (window.Sketchfab) resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = SKETCHFAB_API_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("sketchfab script"));
    document.head.appendChild(script);
  });
}

function ensurePlaying() {
  if (!sketchfabApi) return;
  safe(() => {
    if (animationUid) sketchfabApi.setCurrentAnimationByUID(animationUid);
  });
  safe(() => sketchfabApi.setCycleMode("loopOne"));
  safe(() => sketchfabApi.play());
}

function driveMouthFromOpenness(open) {
  if (!sketchfabApi || !usingApi) return;
  currentOpen += (open - currentOpen) * 0.4;
  const o = speaking ? currentOpen : 0.05;

  if (o < 0.12) {
    safe(() => sketchfabApi.setSpeed(0.2));
    safe(() => sketchfabApi.seekTo(0.05));
    return;
  }

  const t = Math.min(animDuration * 0.9, 0.1 + o * (animDuration * 0.5));
  safe(() => sketchfabApi.setSpeed(0.85 + o * 1.2));
  safe(() => sketchfabApi.seekTo(t));
  safe(() => sketchfabApi.play());
}

function initSketchfabViewer() {
  if (initPromise) return initPromise;

  const iframe = getIframe();
  if (!iframe) return Promise.resolve(null);

  // Affiche tout de suite l’avatar (évite écran vide)
  iframe.src = EMBED_URL;

  initPromise = loadSketchfabScript()
    .then(
      () =>
        new Promise((resolve) => {
          // Recréer un iframe propre pour l’API
          const parent = iframe.parentElement;
          const fresh = document.createElement("iframe");
          fresh.id = "avatar-sketchfab";
          fresh.title = iframe.title;
          fresh.allow = "autoplay; fullscreen; xr-spatial-tracking";
          fresh.setAttribute("allowfullscreen", "");
          fresh.src = "";
          parent.replaceChild(fresh, iframe);

          const client = new window.Sketchfab(fresh);
          let settled = false;
          const finish = (api) => {
            if (settled) return;
            settled = true;
            resolve(api);
          };

          // Si l’API traîne, revenir à l’embed
          window.setTimeout(() => {
            if (!settled) {
              fresh.src = EMBED_URL;
              usingApi = false;
              finish(null);
            }
          }, 6000);

          client.init(MODEL_UID, {
            autostart: 1,
            animation_autoplay: 1,
            transparent: 1,
            ui_infos: 0,
            ui_controls: 0,
            ui_stop: 0,
            ui_animations: 0,
            ui_watermark: 0,
            ui_hint: 0,
            ui_help: 0,
            ui_settings: 0,
            ui_vr: 0,
            ui_fullscreen: 0,
            ui_theme: "dark",
            preload: 1,
            camera: 0,
            success: (api) => {
              sketchfabApi = api;
              usingApi = true;
              api.start();
              api.addEventListener("viewerready", () => {
                api.getAnimations((err, animations) => {
                  if (!err && animations?.length) {
                    animationUid = animations[0][0];
                    if (animations[0][2]) animDuration = Number(animations[0][2]) || 2.5;
                  }
                  ensurePlaying();
                  finish(api);
                });
              });
            },
            error: () => {
              usingApi = false;
              fresh.src = EMBED_URL;
              finish(null);
            },
          });
        })
    )
    .catch(() => {
      usingApi = false;
      showEmbedFallback();
      const el = getIframe();
      if (el) el.src = EMBED_URL;
      return null;
    });

  return initPromise;
}

function estimateCharIndex() {
  if (!speechText) return 0;
  const cps = 13.5 * speechRate;
  const elapsed = (performance.now() - speechStartedAt) / 1000;
  return Math.min(Math.max(speechText.length - 1, 0), Math.max(0, Math.floor(elapsed * cps)));
}

function tickLipSync() {
  if (!speaking || !speechText) {
    driveMouthFromOpenness(0.05);
    return;
  }
  const idx = estimateCharIndex();
  const ch = speechText[idx] || " ";
  const flutter = 0.9 + Math.sin(performance.now() * 0.07) * 0.1;
  driveMouthFromOpenness(opennessForChar(ch) * flutter);
}

export function startLipSync(text = "", rate = 0.9) {
  speechText = String(text || "");
  speechRate = rate || 0.9;
  speechStartedAt = performance.now();
  speaking = true;
  document.getElementById("avatar-stage")?.classList.add("is-speaking");
  ensurePlaying();
  if (lipSyncTimer) window.clearInterval(lipSyncTimer);
  lipSyncTimer = window.setInterval(tickLipSync, 30);
  tickLipSync();
}

export function updateLipSyncWord(word) {
  if (!speaking) return;
  const letters = String(word || "").toLowerCase().replace(/[^a-zàâäéèêëïîôùûüy]/g, "");
  if (!letters) return;
  let best = 0.2;
  for (const ch of letters) best = Math.max(best, opennessForChar(ch));
  driveMouthFromOpenness(best);
}

export function stopLipSync() {
  speaking = false;
  speechText = "";
  document.getElementById("avatar-stage")?.classList.remove("is-speaking");
  if (lipSyncTimer) {
    window.clearInterval(lipSyncTimer);
    lipSyncTimer = null;
  }
  if (sketchfabApi && usingApi) {
    safe(() => sketchfabApi.setSpeed(0.6));
    safe(() => sketchfabApi.play());
  }
}

export function setAvatarSpeaking(isSpeaking) {
  if (isSpeaking) {
    speaking = true;
    document.getElementById("avatar-stage")?.classList.add("is-speaking");
    ensurePlaying();
  } else {
    stopLipSync();
  }
}

export function showAvatarStage(stageEl) {
  if (!stageEl) return;
  stageEl.hidden = false;
  document.body.classList.add("speaking-mode");
  const iframe = getIframe();
  if (iframe && !iframe.src) iframe.src = EMBED_URL;
  initSketchfabViewer();
}

export function hideAvatarStage(stageEl) {
  if (!stageEl) return;
  stageEl.hidden = true;
  document.body.classList.remove("speaking-mode");
  stopLipSync();
}
