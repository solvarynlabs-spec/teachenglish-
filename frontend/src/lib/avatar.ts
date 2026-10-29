/**
 * Avatar Sketchfab « Animated Face » + lip-sync approximatif (play / seek / speed).
 * L'API Sketchfab pilote l'iframe ; l'embed simple ne sert qu'en secours.
 * (Portage de static/avatar3d.js.)
 */

const MODEL_UID = "a57405b64c154f88a7e644abca8cf19b";
const SKETCHFAB_API_URL = "https://static.sketchfab.com/api/sketchfab-viewer-1.12.1.js";
export const AVATAR_EMBED_URL =
  `https://sketchfab.com/models/${MODEL_UID}/embed?autostart=1&ui_theme=dark&transparent=1` +
  `&ui_infos=0&ui_controls=0&ui_stop=0&ui_watermark=0&ui_animations=0&dnt=1`;

type SketchfabApi = {
  start: () => void;
  play: () => void;
  seekTo: (t: number) => void;
  setSpeed: (s: number) => void;
  setCycleMode: (mode: string) => void;
  setCurrentAnimationByUID: (uid: string) => void;
  getAnimations: (cb: (err: unknown, animations: [string, string, number][]) => void) => void;
  addEventListener: (name: string, cb: () => void) => void;
};

type SketchfabClient = { init: (uid: string, options: Record<string, unknown>) => void };

declare global {
  interface Window {
    Sketchfab?: new (iframe: HTMLIFrameElement) => SketchfabClient;
  }
}

const OPEN_BY_CHAR: Record<string, number> = {
  a: 0.95, e: 0.55, i: 0.35, o: 0.8, u: 0.5, y: 0.35,
  m: 0.05, b: 0.06, p: 0.05, f: 0.2, v: 0.22,
  l: 0.4, r: 0.38, s: 0.25, z: 0.25, t: 0.28, d: 0.3, n: 0.28,
};

let sketchfabApi: SketchfabApi | null = null;
let animationUid: string | null = null;
let animDuration = 2.5;
let initializedFor: HTMLIFrameElement | null = null;

let speaking = false;
let speechText = "";
let speechStartedAt = 0;
let speechRate = 0.9;
let lipSyncTimer: number | null = null;
let currentOpen = 0;

function safe(fn: () => void) {
  try {
    fn();
  } catch {
    /* l'API peut refuser un appel pendant le chargement */
  }
}

export function opennessForChar(ch: string): number {
  const c = (ch || "").toLowerCase();
  if (!c || /[\s.,!?;:'"-]/.test(c)) return 0.04;
  return OPEN_BY_CHAR[c] ?? 0.22;
}

function loadSketchfabScript(): Promise<void> {
  if (window.Sketchfab) return Promise.resolve();
  return new Promise((resolve, reject) => {
    let script = document.querySelector<HTMLScriptElement>(`script[src="${SKETCHFAB_API_URL}"]`);
    if (!script) {
      script = document.createElement("script");
      script.src = SKETCHFAB_API_URL;
      script.async = true;
      document.head.appendChild(script);
    }
    script.addEventListener("load", () => resolve());
    script.addEventListener("error", () => reject(new Error("sketchfab script")));
  });
}

function ensurePlaying() {
  const api = sketchfabApi;
  if (!api) return;
  safe(() => animationUid && api.setCurrentAnimationByUID(animationUid));
  safe(() => api.setCycleMode("loopOne"));
  safe(() => api.play());
}

function driveMouth(open: number) {
  const api = sketchfabApi;
  if (!api) return;
  currentOpen += (open - currentOpen) * 0.4;
  const o = speaking ? currentOpen : 0.05;
  if (o < 0.12) {
    safe(() => api.setSpeed(0.2));
    safe(() => api.seekTo(0.05));
    return;
  }
  const t = Math.min(animDuration * 0.9, 0.1 + o * (animDuration * 0.5));
  safe(() => api.setSpeed(0.85 + o * 1.2));
  safe(() => api.seekTo(t));
  safe(() => api.play());
}

/** Initialise l'avatar dans `iframe` (une seule fois par iframe). */
export function initAvatar(iframe: HTMLIFrameElement): Promise<boolean> {
  if (initializedFor === iframe) return Promise.resolve(Boolean(sketchfabApi));
  initializedFor = iframe;
  sketchfabApi = null;

  const fallback = () => {
    sketchfabApi = null;
    iframe.src = AVATAR_EMBED_URL;
  };

  return loadSketchfabScript()
    .then(
      () =>
        new Promise<boolean>((resolve) => {
          let settled = false;
          let handshake = false;
          const finish = (ok: boolean) => {
            if (settled) return;
            settled = true;
            resolve(ok);
          };
          window.setTimeout(() => {
            if (!handshake) {
              fallback();
              finish(false);
            }
          }, 10000);

          new window.Sketchfab!(iframe).init(MODEL_UID, {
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
            success: (api: SketchfabApi) => {
              if (settled) return;
              handshake = true;
              sketchfabApi = api;
              api.start();
              api.addEventListener("viewerready", () => {
                api.getAnimations((err, animations) => {
                  // Format attendu : [[uid, nom, durée], …] — rester tolérant (viewer rechargé, modèle modifié).
                  const first = Array.isArray(animations) ? animations[0] : undefined;
                  if (!err && Array.isArray(first) && typeof first[0] === "string") {
                    animationUid = first[0];
                    animDuration = Number(first[2]) || 2.5;
                  }
                  ensurePlaying();
                  finish(true);
                });
              });
            },
            error: () => {
              fallback();
              finish(false);
            },
          });
        })
    )
    .catch(() => {
      fallback();
      return false;
    });
}

function estimateCharIndex() {
  if (!speechText) return 0;
  const elapsed = (performance.now() - speechStartedAt) / 1000;
  return Math.min(Math.max(speechText.length - 1, 0), Math.max(0, Math.floor(elapsed * 13.5 * speechRate)));
}

function tick() {
  if (!speaking || !speechText) {
    driveMouth(0.05);
    return;
  }
  const ch = speechText[estimateCharIndex()] || " ";
  driveMouth(opennessForChar(ch) * (0.9 + Math.sin(performance.now() * 0.07) * 0.1));
}

export function startLipSync(text: string, rate = 0.9) {
  speechText = text;
  speechRate = rate;
  speechStartedAt = performance.now();
  speaking = true;
  ensurePlaying();
  if (lipSyncTimer) window.clearInterval(lipSyncTimer);
  lipSyncTimer = window.setInterval(tick, 30);
  tick();
}

export function updateLipSyncWord(word: string) {
  if (!speaking) return;
  const letters = word.toLowerCase().replace(/[^a-zàâäéèêëïîôùûüy]/g, "");
  if (!letters) return;
  let best = 0.2;
  for (const ch of letters) best = Math.max(best, opennessForChar(ch));
  driveMouth(best);
}

export function stopLipSync() {
  speaking = false;
  speechText = "";
  if (lipSyncTimer) {
    window.clearInterval(lipSyncTimer);
    lipSyncTimer = null;
  }
  const api = sketchfabApi;
  if (api) {
    safe(() => api.setSpeed(0.6));
    safe(() => api.play());
  }
}
