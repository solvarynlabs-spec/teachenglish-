import { useCallback, useEffect, useRef, useState } from "react";
import { startLipSync, stopLipSync, updateLipSyncWord } from "./avatar";
import { stripMarkdown } from "./markdown";

/* ---------- Synthèse vocale du coach (anglais) ---------- */

function pickEnglishVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis?.getVoices?.() ?? [];
  return (
    voices.find((v) => /^en(-|_)/i.test(v.lang) && /US|GB|UK|AU/i.test(v.lang)) ??
    voices.find((v) => /^en/i.test(v.lang)) ??
    null
  );
}

export function useSpeechSynthesis() {
  const [speaking, setSpeaking] = useState(false);
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;

  const stop = useCallback(() => {
    if (supported) window.speechSynthesis.cancel();
    stopLipSync();
    setSpeaking(false);
  }, [supported]);

  const speak = useCallback(
    (markdownText: string) => {
      if (!supported) return;
      const text = stripMarkdown(markdownText).replace(/\s+/g, " ").trim();
      if (!text) return;
      window.speechSynthesis.cancel();
      const rate = 0.9;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "en-US";
      utterance.rate = rate;
      const voice = pickEnglishVoice();
      if (voice) utterance.voice = voice;
      utterance.onboundary = (event) => {
        if (event.name && event.name !== "word") return;
        updateLipSyncWord(text.substr(event.charIndex, event.charLength || 10));
      };
      utterance.onstart = () => {
        setSpeaking(true);
        startLipSync(text, rate);
      };
      utterance.onend = utterance.onerror = () => {
        stopLipSync();
        setSpeaking(false);
      };
      window.speechSynthesis.speak(utterance);
    },
    [supported]
  );

  useEffect(() => stop, [stop]);
  return { supported, speaking, speak, stop };
}

/* ---------- Dictée (micro → texte) ---------- */

type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};

type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | undefined {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

export function useDictation(onText: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const recognitionRef = useRef<Recognition | null>(null);
  const supported = typeof window !== "undefined" && Boolean(recognitionCtor());

  const stop = useCallback(() => recognitionRef.current?.stop(), []);

  const start = useCallback(
    (lang: string, baseText = "") => {
      const Ctor = recognitionCtor();
      if (!Ctor || recognitionRef.current) return;
      const recognition = new Ctor();
      recognition.lang = lang;
      recognition.interimResults = true;
      recognition.continuous = false;
      const prefix = baseText.trim() ? `${baseText.trim()} ` : "";
      recognition.onresult = (event) => {
        let transcript = "";
        for (let i = 0; i < event.results.length; i += 1) transcript += event.results[i][0].transcript;
        onText(prefix + transcript.trim());
      };
      recognition.onerror = (event) => {
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          setError("Accès au micro refusé. Autorisez le micro dans le navigateur pour dicter.");
        } else if (event.error !== "no-speech" && event.error !== "aborted") {
          setError(`Dictée interrompue (${event.error}).`);
        }
      };
      recognition.onend = () => {
        recognitionRef.current = null;
        setListening(false);
      };
      setError("");
      try {
        recognition.start();
        recognitionRef.current = recognition;
        setListening(true);
      } catch {
        setListening(false);
      }
    },
    [onText]
  );

  useEffect(() => () => recognitionRef.current?.stop(), []);
  return { supported, listening, error, start, stop };
}
