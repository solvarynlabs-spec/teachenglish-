import { useCallback, useEffect, useRef, useState } from "react";
import type { IconName } from "../components/Icon";
import { useApp } from "../state/AppContext";
import type { IeltsBands, IeltsMe, IeltsModule, IeltsPlacementResult, IeltsSkill } from "../types";
import { api } from "./api";

export const SKILLS: IeltsSkill[] = ["listening", "reading", "writing", "speaking"];

export const SKILL_META: Record<
  IeltsSkill,
  { label: string; agent: string; agentName: string; icon: IconName; photo: string; pitch: string }
> = {
  listening: {
    label: "Listening",
    agent: "ielts_listening",
    agentName: "Agent Listening",
    icon: "volume",
    photo: "/static/img/campus/amphi-medea.jpg",
    pitch: "Des enregistrements lus à voix haute, des questions au format officiel et la correction ligne par ligne.",
  },
  reading: {
    label: "Reading",
    agent: "ielts_reading",
    agentName: "Agent Reading",
    icon: "book",
    photo: "/static/img/campus/universite-alger.jpg",
    pitch: "Des textes à votre niveau, True / False / Not Given, QCM et complétion, avec les justifications.",
  },
  writing: {
    label: "Writing",
    agent: "ielts_writing",
    agentName: "Agent Writing",
    icon: "pen",
    photo: "/static/img/campus/usthb.jpg",
    pitch: "Sujets Task 1 et Task 2, notation sur les 4 critères officiels, corrections et paragraphe réécrit.",
  },
  speaking: {
    label: "Speaking",
    agent: "ielts_speaking",
    agentName: "Agent Speaking",
    icon: "mic",
    photo: "/static/img/campus/etudiants-djemila.jpg",
    pitch: "Un examinateur vocal : Parts 1, 2 et 3, un conseil après chaque réponse et un band estimé.",
  },
};

export const CRITERIA_LABEL: Record<string, string> = {
  task: "Task response",
  coherence: "Coherence & cohesion",
  lexical: "Lexical resource",
  grammar: "Grammar",
  fluency: "Fluency & coherence",
  pronunciation: "Pronunciation",
};

export const MODULE_LABEL: Record<IeltsModule, string> = {
  academic: "IELTS Academic",
  general: "IELTS General Training",
};

export function skillFromAgent(agentId: string): IeltsSkill | undefined {
  return SKILLS.find((s) => SKILL_META[s].agent === agentId);
}

export function formatBand(band: number | null | undefined) {
  return band == null ? "—" : band.toFixed(1);
}

/** Short CEFR equivalence, as published by IELTS. */
export function cefrForBand(band: number) {
  if (band >= 8.5) return "C2";
  if (band >= 7) return "C1";
  if (band >= 5.5) return "B2";
  if (band >= 4) return "B1";
  return "A2";
}

/* ---------- Niveau mesuré (compte ou invité) ---------- */

const GUEST_KEY = "teachinenglish_ielts_guest";

type Level = {
  module: IeltsModule;
  overall: number | null;
  bands: IeltsBands | null;
  target: number | null;
  estimated: IeltsSkill[];
  history: IeltsMe["history"];
};

const EMPTY: Level = { module: "academic", overall: null, bands: null, target: null, estimated: [], history: [] };

function readGuest(): Level {
  try {
    const raw = localStorage.getItem(GUEST_KEY);
    if (!raw) return EMPTY;
    const saved = JSON.parse(raw) as Partial<Level>;
    return { ...EMPTY, ...saved, history: [] };
  } catch {
    return EMPTY;
  }
}

export function rememberGuestResult(result: IeltsPlacementResult) {
  try {
    const previous = readGuest();
    localStorage.setItem(
      GUEST_KEY,
      JSON.stringify({
        module: result.module,
        overall: result.overall,
        bands: result.bands,
        estimated: result.estimated,
        target: previous.target,
      })
    );
  } catch {
    /* stockage indisponible : le résultat reste affiché pour la session */
  }
}

/** The learner's IELTS level: from the account when signed in, else from this browser. */
export function useIeltsLevel() {
  const { user } = useApp();
  const [level, setLevel] = useState<Level>(() => (user ? EMPTY : readGuest()));
  const [loading, setLoading] = useState(Boolean(user));

  const refresh = useCallback(async () => {
    if (!user) {
      setLevel(readGuest());
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const me = await api.ieltsMe();
      setLevel({
        module: me.module ?? me.latest?.module ?? "academic",
        overall: me.latest?.overall ?? null,
        bands: me.latest?.bands ?? null,
        target: me.target_band,
        estimated: me.latest?.estimated ?? [],
        history: me.history,
      });
    } catch {
      setLevel(EMPTY);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const update = useCallback(
    async (fields: { module?: IeltsModule; target_band?: number | null }) => {
      if (user) {
        await api.ieltsUpdateMe(fields);
        await refresh();
        return;
      }
      const next = {
        ...readGuest(),
        ...(fields.module ? { module: fields.module } : {}),
        ...("target_band" in fields ? { target: fields.target_band ?? null } : {}),
      };
      try {
        localStorage.setItem(GUEST_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      setLevel(next);
    },
    [user, refresh]
  );

  return { ...level, loading, refresh, update };
}

/* ---------- Lecture audio des scripts Listening (synthèse vocale du navigateur) ---------- */

function englishVoices(): SpeechSynthesisVoice[] {
  const voices = window.speechSynthesis?.getVoices?.() ?? [];
  const en = voices.filter((v) => /^en([-_]|$)/i.test(v.lang));
  // Voix britanniques d'abord : l'IELTS utilise surtout des accents britanniques et australiens.
  return en.sort((a, b) => Number(/GB|AU/i.test(b.lang)) - Number(/GB|AU/i.test(a.lang)));
}

type Segment = { speaker: string | null; text: string };

export function splitScript(script: string): Segment[] {
  const segments: Segment[] = [];
  for (const raw of script.split(/\n+/)) {
    const line = raw.trim();
    if (!line) continue;
    const match = /^([A-Z][\w .'-]{0,30}):\s*(.+)$/.exec(line);
    if (match) segments.push({ speaker: match[1].trim(), text: match[2] });
    else segments.push({ speaker: null, text: line });
  }
  return segments;
}

/** Plays a script with one voice per speaker. `rate` < 1 slows it down for lower bands. */
export function useScriptPlayer() {
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;
  const [playing, setPlaying] = useState(false);
  const [plays, setPlays] = useState(0);
  const token = useRef(0);

  const stop = useCallback(() => {
    token.current += 1;
    if (supported) window.speechSynthesis.cancel();
    setPlaying(false);
  }, [supported]);

  const play = useCallback(
    (script: string, rate = 0.95) => {
      if (!supported) return;
      stop();
      const mine = token.current;
      const voices = englishVoices();
      const speakers: string[] = [];
      const segments = splitScript(script);
      segments.forEach((segment, index) => {
        let voice: SpeechSynthesisVoice | undefined;
        if (segment.speaker) {
          if (!speakers.includes(segment.speaker)) speakers.push(segment.speaker);
          voice = voices[speakers.indexOf(segment.speaker) % Math.max(1, voices.length)];
        } else {
          voice = voices[0];
        }
        const utterance = new SpeechSynthesisUtterance(segment.text);
        utterance.lang = voice?.lang ?? "en-GB";
        if (voice) utterance.voice = voice;
        utterance.rate = rate;
        if (index === segments.length - 1) {
          utterance.onend = utterance.onerror = () => {
            if (token.current === mine) setPlaying(false);
          };
        }
        window.speechSynthesis.speak(utterance);
      });
      setPlaying(true);
      setPlays((n) => n + 1);
    },
    [supported, stop]
  );

  const reset = useCallback(() => {
    stop();
    setPlays(0);
  }, [stop]);

  useEffect(() => stop, [stop]);
  return { supported, playing, plays, play, stop, reset };
}

/** Speech rate adapted to the band: slower below 5.5, natural speed from band 7. */
export function rateForBand(band: number | null | undefined) {
  if (band == null) return 0.95;
  if (band < 5.5) return 0.9;
  if (band < 7) return 0.95;
  return 1.05;
}

/** Extracts the hidden audio script of a Listening agent reply. */
export function extractAudio(reply: string): { script: string | null; visible: string } {
  const match = /<audio>([\s\S]*?)(<\/audio>|$)/i.exec(reply);
  if (!match) return { script: null, visible: reply };
  const complete = /<\/audio>/i.test(match[0]);
  const visible = (reply.slice(0, match.index) + reply.slice(match.index + match[0].length)).trim();
  return { script: complete ? match[1].trim() : null, visible };
}
