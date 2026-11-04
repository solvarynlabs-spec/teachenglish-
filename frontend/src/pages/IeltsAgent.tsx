import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { AppShell } from "../components/AppShell";
import { Icon } from "../components/Icon";
import { getLang } from "../i18n";
import { ApiError, streamChat } from "../lib/api";
import {
  MODULE_LABEL,
  SKILLS,
  SKILL_META,
  extractAudio,
  formatBand,
  rateForBand,
  useIeltsLevel,
  useScriptPlayer,
} from "../lib/ielts";
import { renderMarkdown } from "../lib/markdown";
import { useDictation, useSpeechSynthesis } from "../lib/speech";
import type { IeltsSkill } from "../types";

type ChatMessage = { id: number; role: "user" | "assistant"; content: string; pending?: boolean; failed?: boolean };

/** Ready-made requests sent to the agent (in English: the agents work in English). */
const STARTERS: Record<IeltsSkill, { label: string; message: string }[]> = {
  listening: [
    { label: "Section 1 · conversation", message: "Start a new Listening exercise: Section 1, an everyday conversation with form completion." },
    { label: "Section 3 · discussion", message: "Start a new Listening exercise: Section 3, students discussing a project, with multiple choice." },
    { label: "Section 4 · cours", message: "Start a new Listening exercise: Section 4, a short academic lecture with note completion." },
  ],
  reading: [
    { label: "True / False / Not Given", message: "Give me a new Reading passage with True / False / Not Given questions." },
    { label: "Matching headings", message: "Give me a new Reading passage with matching headings questions." },
    { label: "Exercice complet", message: "Give me a full Reading exercise at my level, with mixed question types." },
  ],
  writing: [
    { label: "Sujet Task 1", message: "Give me a Writing Task 1 prompt at my level." },
    { label: "Sujet Task 2", message: "Give me a Writing Task 2 essay prompt at my level." },
    { label: "Corriger mon texte", message: "I am going to paste a text I wrote. Grade it with the four IELTS criteria." },
  ],
  speaking: [
    { label: "Test complet", message: "Let's start a full Speaking test from Part 1." },
    { label: "Part 2 · cue card", message: "Give me a Part 2 cue card and examine me." },
    { label: "Part 3 · discussion", message: "Let's practise Part 3 discussion questions." },
  ],
};

export function IeltsAgentPage() {
  const { skill } = useParams();
  if (!skill || !SKILLS.includes(skill as IeltsSkill)) return <Navigate to="/ielts" replace />;
  return <AgentChat key={skill} skill={skill as IeltsSkill} />;
}

function AgentChat({ skill }: { skill: IeltsSkill }) {
  const meta = SKILL_META[skill];
  const level = useIeltsLevel();
  const band = level.bands?.[skill] ?? null;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [voiceOn, setVoiceOn] = useState(skill === "speaking");
  const [autoSend, setAutoSend] = useState(skill === "speaking");
  const nextId = useRef(1);
  const chatRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const tts = useSpeechSynthesis();
  const dictation = useDictation(setInput);
  const wasListening = useRef(false);
  const inputValue = useRef(input);
  inputValue.current = input;

  useEffect(() => {
    chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const send = useCallback(
    async (text?: string, event?: FormEvent) => {
      event?.preventDefault();
      const message = (text ?? inputValue.current).trim();
      if (!message || busy) return;
      tts.stop();
      dictation.stop();
      setError("");
      setInput("");
      setBusy(true);
      const replyId = nextId.current + 1;
      setMessages((list) => [
        ...list,
        { id: nextId.current, role: "user", content: message },
        { id: replyId, role: "assistant", content: "", pending: true },
      ]);
      nextId.current += 2;
      const update = (patch: Partial<ChatMessage>) =>
        setMessages((list) => list.map((m) => (m.id === replyId ? { ...m, ...patch } : m)));

      const controller = new AbortController();
      abortRef.current = controller;
      try {
        const done = await streamChat(
          {
            agent_id: meta.agent,
            message,
            conversation_id: conversationId,
            domain: "pedagogie",
            audience: "professeur",
            model: "",
            band,
            ielts_module: level.module,
            target_band: level.target,
            lang: getLang(),
          },
          {
            onMeta: (m) => setConversationId(m.conversation_id),
            onDelta: (content) => update({ content, pending: false }),
          },
          controller.signal
        );
        setConversationId(done.conversation_id);
        update({ content: done.reply, pending: false });
        if (skill === "speaking" && voiceOn) tts.speak(done.reply);
      } catch (e) {
        if (controller.signal.aborted) return;
        const limited = e instanceof ApiError && e.status === 429;
        update({
          content: limited ? "Limite quotidienne atteinte." : "Impossible de générer une réponse.",
          pending: false,
          failed: true,
        });
        setError(e instanceof Error ? e.message : "Erreur inattendue.");
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        setBusy(false);
      }
    },
    [busy, band, conversationId, dictation, level.module, level.target, meta.agent, skill, tts, voiceOn]
  );

  // Mode mains libres (Speaking) : la réponse dictée part dès que le micro s'arrête.
  useEffect(() => {
    if (wasListening.current && !dictation.listening && autoSend && inputValue.current.trim()) send();
    wasListening.current = dictation.listening;
  }, [dictation.listening, autoSend, send]);

  function reset() {
    abortRef.current?.abort();
    tts.stop();
    dictation.stop();
    setMessages([]);
    setConversationId(null);
    setError("");
  }

  function toggleMic() {
    if (dictation.listening) dictation.stop();
    else {
      tts.stop();
      dictation.start("en-GB", inputValue.current);
    }
  }

  function onKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing && skill !== "writing") {
      event.preventDefault();
      send();
    }
  }

  const words = (input.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) ?? []).length;

  return (
    <AppShell wide>
      <div className={`ielts-agent agent-${skill}`}>
        <header className="agent-head">
          <img src={meta.photo} alt="" aria-hidden="true" />
          <div className="agent-head-copy">
            <Link to="/ielts" className="back-link-inline">
              <Icon name="arrowLeft" className="icon icon-sm" /> Espace IELTS
            </Link>
            <h1>
              <Icon name={meta.icon} /> {meta.agentName}
            </h1>
            <p>{meta.pitch}</p>
          </div>
          <div className="agent-level">
            <span>Votre niveau</span>
            <strong>{formatBand(band)}</strong>
            <small>{MODULE_LABEL[level.module]}</small>
            {level.target != null && <small>Objectif : band {formatBand(level.target)}</small>}
            {band == null && !level.loading && (
              <Link to="/ielts/test" className="btn btn-primary btn-sm">
                Mesurer mon niveau
              </Link>
            )}
          </div>
        </header>

        <nav className="agent-switch" aria-label="Agents IELTS">
          {SKILLS.map((s) => (
            <Link key={s} to={`/ielts/${s}`} className={s === skill ? "is-active" : ""} aria-current={s === skill ? "page" : undefined}>
              <Icon name={SKILL_META[s].icon} className="icon icon-sm" /> {SKILL_META[s].label}
              <small>{formatBand(level.bands?.[s])}</small>
            </Link>
          ))}
        </nav>

        <section className="agent-chat panel-card">
          <div className="agent-messages" ref={chatRef} aria-live="polite">
            {messages.length === 0 ? (
              <div className="agent-empty">
                <span className="agent-avatar">
                  <Icon name={meta.icon} />
                </span>
                <h2>Que voulez-vous travailler ?</h2>
                <p className="muted">
                  {band == null
                    ? "L’agent démarre au band 5.5 et s’ajuste à vos réponses. Passez le test pour un réglage précis."
                    : "Les exercices sont calibrés juste au-dessus de votre band actuel."}
                </p>
                <div className="starter-list">
                  {STARTERS[skill].map((s) => (
                    <button key={s.label} type="button" className="starter" onClick={() => send(s.message)} disabled={busy}>
                      {s.label} <Icon name="arrowRight" className="icon icon-sm" />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <Bubble key={m.id} message={m} skill={skill} band={band} onSpeak={() => tts.speak(m.content)} />
              ))
            )}
          </div>

          <form className="agent-composer" onSubmit={(e) => send(undefined, e)}>
            <textarea
              ref={inputRef}
              lang="en"
              rows={skill === "writing" ? 6 : 2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKey}
              placeholder={
                skill === "writing"
                  ? "Paste or write your text here…"
                  : skill === "speaking"
                    ? "Press the microphone and answer aloud…"
                    : "Type your answers, e.g. 1 B, 2 True, 3 library…"
              }
              disabled={busy}
            />
            <div className="composer-bar">
              {dictation.supported && (
                <button
                  type="button"
                  className={`btn btn-icon${dictation.listening ? " is-recording" : ""}`}
                  onClick={toggleMic}
                  aria-label={dictation.listening ? "Arrêter la dictée" : "Dicter en anglais"}
                  title={dictation.listening ? "Arrêter la dictée" : "Dicter en anglais"}
                >
                  <Icon name={dictation.listening ? "stop" : "mic"} />
                </button>
              )}
              {skill === "speaking" && (
                <>
                  <label className="toggle">
                    <input type="checkbox" checked={voiceOn} onChange={(e) => setVoiceOn(e.target.checked)} /> Voix de
                    l’examinateur
                  </label>
                  <label className="toggle">
                    <input type="checkbox" checked={autoSend} onChange={(e) => setAutoSend(e.target.checked)} /> Envoi
                    automatique
                  </label>
                </>
              )}
              {skill === "writing" && <span className="word-count">{words} mots</span>}
              <span className="spacer" />
              {messages.length > 0 && (
                <button type="button" className="btn btn-text btn-sm" onClick={reset}>
                  <Icon name="refresh" className="icon icon-sm" /> Nouvelle session
                </button>
              )}
              <button type="submit" className="btn btn-primary" disabled={busy || !input.trim()}>
                {busy ? "…" : "Envoyer"} <Icon name="send" />
              </button>
            </div>
            {(error || dictation.error) && (
              <p className="form-error" role="alert">
                {error || dictation.error}
              </p>
            )}
          </form>
        </section>
      </div>
    </AppShell>
  );
}

function Bubble({
  message,
  skill,
  band,
  onSpeak,
}: {
  message: ChatMessage;
  skill: IeltsSkill;
  band: number | null;
  onSpeak: () => void;
}) {
  const isAgent = message.role === "assistant";
  const { script, visible } = isAgent && skill === "listening" ? extractAudio(message.content) : { script: null, visible: message.content };
  return (
    <div className={`agent-bubble ${isAgent ? "from-agent" : "from-me"}${message.failed ? " failed" : ""}`}>
      {message.pending ? (
        <span className="typing" aria-label="L’agent écrit">
          <i />
          <i />
          <i />
        </span>
      ) : (
        <>
          {script && <AudioCard script={script} band={band} />}
          {isAgent ? (
            <div className="message-body" lang="en" dangerouslySetInnerHTML={{ __html: renderMarkdown(visible) }} />
          ) : (
            <p lang="en">{visible}</p>
          )}
          {isAgent && skill === "speaking" && !message.failed && (
            <button type="button" className="btn btn-text btn-sm" onClick={onSpeak}>
              <Icon name="volume" className="icon icon-sm" /> Réécouter
            </button>
          )}
        </>
      )}
    </div>
  );
}

function AudioCard({ script, band }: { script: string; band: number | null }) {
  const player = useScriptPlayer();
  const [rate, setRate] = useState(rateForBand(band));
  const [showScript, setShowScript] = useState(false);
  return (
    <div className="listen-box in-chat">
      <button
        type="button"
        className="listen-play"
        disabled={!player.supported}
        onClick={() => (player.playing ? player.stop() : player.play(script, rate))}
        aria-label={player.playing ? "Arrêter l’écoute" : "Écouter l’enregistrement"}
      >
        <Icon name={player.playing ? "stop" : "play"} />
      </button>
      <div>
        <strong>{player.playing ? "Écoute en cours…" : "Enregistrement"}</strong>
        <span className="muted">
          Écouté {player.plays} fois · à l’examen, une seule écoute
        </span>
      </div>
      <label className="rate">
        <span>Vitesse</span>
        <select value={rate} onChange={(e) => setRate(Number(e.target.value))}>
          <option value={0.8}>0.8×</option>
          <option value={0.9}>0.9×</option>
          <option value={0.95}>0.95×</option>
          <option value={1}>1×</option>
          <option value={1.05}>1.05×</option>
          <option value={1.15}>1.15×</option>
        </select>
      </label>
      <button type="button" className="btn btn-text btn-sm" onClick={() => setShowScript((v) => !v)} aria-expanded={showScript}>
        {showScript ? "Masquer la transcription" : "Afficher la transcription"}
      </button>
      {showScript && (
        <p className="script" lang="en">
          {script}
        </p>
      )}
    </div>
  );
}
