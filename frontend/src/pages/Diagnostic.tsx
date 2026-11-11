import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Icon, type IconName } from "../components/Icon";
import { AppShell } from "../components/AppShell";
import { api } from "../lib/api";
import { useDictation } from "../lib/speech";
import { useApp } from "../state/AppContext";
import type { AttemptState, DiagnosticQuestion, DiagnosticTask } from "../types";

const KEYS = ["a", "b", "c", "d"];
const MAX_PLAYS = 2;
const ATTEMPT_KEY = "teachinenglish_diagnostic_attempt";

/** Les cinq compétences évaluées par les questions, puis les deux productions (facultatives). */
const TEST_SKILLS: { id: string; label: string; text: string; icon: IconName; color: string }[] = [
  { id: "grammar", label: "Grammaire", text: "Temps, accords, structures de phrase", icon: "pen", color: "#1f5fbf" },
  { id: "vocab", label: "Vocabulaire académique", text: "Termes de cours et de recherche", icon: "book", color: "#6b3fa0" },
  { id: "reading", label: "Compréhension écrite", text: "Extraits d’articles et de supports", icon: "file", color: "#0e6e8c" },
  { id: "listening", label: "Compréhension orale", text: "Extraits lus à voix haute (2 écoutes)", icon: "volume", color: "#0f7b5f" },
  { id: "amphi", label: "Expressions d’enseignement", text: "Formules d’amphi et de TD", icon: "presentation", color: "#b4461b" },
];
const PRODUCTIONS: { id: string; label: string; text: string; icon: IconName }[] = [
  { id: "writing", label: "Expression écrite", text: "Un court texte sur votre discipline", icon: "pen" },
  { id: "speaking", label: "Expression orale", text: "Une minute pour expliquer un concept", icon: "mic" },
];

function skillColor(skill: string) {
  return TEST_SKILLS.find((s) => s.id === skill)?.color ?? "#1f5fbf";
}

function countWords(text: string) {
  return (text.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) ?? []).length;
}

export function DiagnosticPage() {
  const { recordDiagnostic, profile, audienceLabel, domainLabel } = useApp();
  const navigate = useNavigate();
  const [attempt, setAttempt] = useState<AttemptState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Reprise d'un test en cours après un rechargement de la page.
  useEffect(() => {
    let id: string | null = null;
    try {
      id = sessionStorage.getItem(ATTEMPT_KEY);
    } catch {
      /* stockage indisponible */
    }
    if (id) api.diagnosticAttempt(id).then((a) => (a.result ? undefined : setAttempt(a)), () => undefined);
  }, []);

  const apply = useCallback(
    (next: AttemptState) => {
      try {
        if (next.result) sessionStorage.removeItem(ATTEMPT_KEY);
        else sessionStorage.setItem(ATTEMPT_KEY, next.attempt_id);
      } catch {
        /* ignore */
      }
      if (next.result) {
        recordDiagnostic(next.result);
        navigate("/feuille-de-route");
      } else {
        setAttempt(next);
      }
    },
    [navigate, recordDiagnostic]
  );

  const run = useCallback(
    async (action: () => Promise<AttemptState>, fallback: string) => {
      setBusy(true);
      setError("");
      try {
        apply(await action());
      } catch (e) {
        setError(e instanceof Error ? e.message : fallback);
      } finally {
        setBusy(false);
      }
    },
    [apply]
  );

  const question = attempt?.question ?? null;
  const task = attempt?.task ?? null;

  return (
    <AppShell>
      <div className="lt">
        {question ? (
          <QuestionStep
            key={question.id}
            question={question}
            busy={busy}
            onChoose={(choiceId) =>
              run(() => api.answerDiagnostic(attempt!.attempt_id, question.id, choiceId), "Réponse non enregistrée. Réessayez.")
            }
          />
        ) : task ? (
          <ProductionStep
            key={task.skill}
            task={task}
            busy={busy}
            onSubmit={(text) =>
              run(() => api.productionDiagnostic(attempt!.attempt_id, task.skill, text), "L’évaluation a échoué. Réessayez.")
            }
          />
        ) : (
          <Intro
            busy={busy}
            profileLine={profile?.audience ? `${audienceLabel(profile.audience)} · ${domainLabel(profile.domain)}` : ""}
            onStart={() => run(api.startDiagnostic, "Impossible de démarrer le test.")}
          />
        )}
        {error && (
          <p className="form-error lt-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </AppShell>
  );
}

/* ---------- Accueil du test ---------- */

function Intro({ busy, profileLine, onStart }: { busy: boolean; profileLine: string; onStart: () => void }) {
  return (
    <div className="lt-intro">
      <section className="lt-hero" aria-labelledby="diag-title">
        <img src="/static/img/pages/test-de-niveau.jpg" alt="" decoding="async" />
        <div className="lt-hero-copy">
          <Link to="/profil" className="lt-back">
            <Icon name="arrowLeft" className="icon icon-sm" /> Profil
          </Link>
          <span className="lt-kicker">Étape 2 sur 4 · Test de positionnement</span>
          <h1 id="diag-title">Évaluons votre anglais académique</h1>
          {profileLine && <p className="lt-profile">{profileLine}</p>}
          <ul className="lt-facts" aria-label="Le test en bref">
            <li>
              <Icon name="quiz" className="icon icon-sm" /> <strong>15</strong> questions
            </li>
            <li>
              <Icon name="clock" className="icon icon-sm" /> <strong>10–15</strong> min
            </li>
            <li>
              <Icon name="gauge" className="icon icon-sm" /> adaptatif <strong>A2 → C1</strong>
            </li>
          </ul>
          <button type="button" className="btn btn-lg lt-start" onClick={onStart} disabled={busy}>
            {busy && <span className="spinner" aria-hidden="true" />}
            Commencer le test <Icon name="arrowRight" />
          </button>
        </div>
        <span className="photo-credit">Photo : Nillerdk · CC BY-SA 3.0</span>
      </section>

      <section className="lt-section" aria-labelledby="lt-skills-title">
        <h2 id="lt-skills-title">Ce qui est évalué</h2>
        <ul className="lt-skills">
          {TEST_SKILLS.map((s, i) => (
            <li key={s.id} style={{ "--skill": s.color, "--i": i } as CSSProperties}>
              <span className="lt-skill-icon">
                <Icon name={s.icon} />
              </span>
              <strong>{s.label}</strong>
              <small>{s.text}</small>
            </li>
          ))}
        </ul>
        <ul className="lt-productions">
          {PRODUCTIONS.map((p) => (
            <li key={p.id}>
              <Icon name={p.icon} className="icon icon-sm" />
              <span>
                <strong>{p.label}</strong> <em>facultatif</em>
                <small>{p.text}, évalué par l’IA</small>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="lt-section lt-rules" aria-label="Avant de commencer">
        <p>
          <Icon name="refresh" className="icon icon-sm" /> La difficulté s’ajuste à chaque réponse. Pas de retour en arrière :
          répondez à votre premier réflexe.
        </p>
        <p>
          <Icon name="shield" className="icon icon-sm" /> Le résultat est une <strong>estimation</strong> de votre niveau
          (CECRL), pas une certification. Vos réponses écrites et orales sont transmises au modèle d’IA pour être évaluées ;
          aucun enregistrement audio n’est conservé, seule la transcription est envoyée.
        </p>
      </section>
    </div>
  );
}

/* ---------- Barre de progression ---------- */

function Progress({ index, total, color, label }: { index: number; total: number; color: string; label: string }) {
  return (
    <div className="lt-progress" style={{ "--skill": color } as CSSProperties}>
      <div className="lt-progress-top">
        <span className="lt-skill-chip">{label}</span>
        <span className="lt-count">
          <strong>{index}</strong> / {total}
        </span>
      </div>
      <div className="lt-segments" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={index - 1} aria-label="Progression du test">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={i < index - 1 ? "is-done" : i === index - 1 ? "is-current" : undefined} />
        ))}
      </div>
    </div>
  );
}

/* ---------- Questions à choix multiples ---------- */

function useReadAloud() {
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;
  const [playing, setPlaying] = useState(false);
  const [plays, setPlays] = useState(0);

  const stop = useCallback(() => {
    if (supported) window.speechSynthesis.cancel();
    setPlaying(false);
  }, [supported]);

  const play = useCallback(
    (text: string) => {
      if (!supported) return;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices();
      const voice = voices.find((v) => /^en[-_](GB|US)/i.test(v.lang)) ?? voices.find((v) => /^en/i.test(v.lang));
      if (voice) utterance.voice = voice;
      utterance.lang = voice?.lang ?? "en-GB";
      utterance.rate = 0.92;
      utterance.onend = utterance.onerror = () => setPlaying(false);
      window.speechSynthesis.speak(utterance);
      setPlaying(true);
      setPlays((n) => n + 1);
    },
    [supported]
  );

  useEffect(() => stop, [stop]);
  return { supported, playing, plays, play, stop };
}

function QuestionStep({ question, busy, onChoose }: { question: DiagnosticQuestion; busy: boolean; onChoose: (choiceId: string) => void }) {
  const audio = useReadAloud();
  const [picked, setPicked] = useState<string | null>(null);
  const color = skillColor(question.skill);

  const choose = useCallback(
    (choiceId: string) => {
      if (busy || picked) return;
      audio.stop();
      setPicked(choiceId);
      onChoose(choiceId);
    },
    [audio, busy, picked, onChoose]
  );

  // Une réponse refusée (erreur réseau) peut être redonnée.
  useEffect(() => {
    if (!busy) setPicked(null);
  }, [busy]);

  // Raccourcis clavier : A / B / C ou 1 / 2 / 3
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target instanceof HTMLElement && event.target.closest("textarea, input, select")) return;
      const key = event.key.toLowerCase();
      const index = KEYS.includes(key) ? KEYS.indexOf(key) : Number(key) - 1;
      const choice = question.choices[index];
      if (choice) choose(choice.id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [question, choose]);

  return (
    <section className="lt-card" style={{ "--skill": color } as CSSProperties} aria-labelledby="diag-question" aria-busy={busy}>
      <Progress index={question.index} total={question.total} color={color} label={question.skill_label} />

      {question.script && (
        <div className="lt-listen">
          <button
            type="button"
            className={`lt-play${audio.playing ? " is-playing" : ""}`}
            onClick={() => (audio.playing ? audio.stop() : audio.play(question.script!))}
            disabled={!audio.supported || (!audio.playing && audio.plays >= MAX_PLAYS)}
            aria-label={audio.playing ? "Arrêter l’écoute" : "Écouter l’enregistrement"}
          >
            <Icon name={audio.playing ? "stop" : "play"} />
          </button>
          <div>
            <strong>{audio.playing ? "Écoute en cours…" : "Écoutez l’extrait, puis répondez"}</strong>
            <span>
              {audio.supported
                ? `${Math.max(0, MAX_PLAYS - audio.plays)} écoute(s) restante(s)`
                : "Votre navigateur ne lit pas l’audio : utilisez Chrome ou Edge."}
            </span>
          </div>
          {audio.playing && (
            <span className="lt-wave" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </span>
          )}
        </div>
      )}
      {question.passage && (
        <blockquote className="lt-passage" lang="en">
          {question.passage}
        </blockquote>
      )}

      <h1 id="diag-question" className="lt-prompt">
        {question.prompt}
      </h1>

      <div className="lt-choices" role="group" aria-labelledby="diag-question">
        {question.choices.map((choice, i) => (
          <button
            key={`${question.id}-${choice.id}`}
            type="button"
            className={`lt-choice${picked === choice.id ? " is-picked" : ""}`}
            style={{ "--i": i } as CSSProperties}
            onClick={() => choose(choice.id)}
            disabled={busy || (picked !== null && picked !== choice.id)}
            aria-pressed={picked === choice.id}
          >
            <span className="lt-key" aria-hidden="true">
              {picked === choice.id && busy ? <span className="spinner" /> : KEYS[i].toUpperCase()}
            </span>
            <span lang="en">{choice.text}</span>
          </button>
        ))}
      </div>
      <p className="lt-hint">
        <Icon name="sparkle" className="icon icon-sm" /> Astuce : touches A, B, C du clavier.
      </p>
    </section>
  );
}

/* ---------- Expression écrite et orale ---------- */

function ProductionStep({ task, busy, onSubmit }: { task: DiagnosticTask; busy: boolean; onSubmit: (text: string) => void }) {
  const speaking = task.skill === "speaking";
  const [text, setText] = useState("");
  const textRef = useRef(text);
  textRef.current = text;
  const dictation = useDictation(setText);
  const [seconds, setSeconds] = useState(0);
  const words = countWords(text);
  const color = speaking ? "#0f7b5f" : "#6b3fa0";

  useEffect(() => {
    if (!dictation.listening) return;
    const timer = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [dictation.listening]);

  // Durée maximale de dictée fixée par l'administration (cahier des charges §5.5).
  const [maxSeconds, setMaxSeconds] = useState(120);
  useEffect(() => {
    if (speaking) api.publicLimits().then((l) => setMaxSeconds(l.voice_max_seconds), () => undefined);
  }, [speaking]);
  useEffect(() => {
    if (dictation.listening && seconds >= maxSeconds) dictation.stop();
  }, [seconds, maxSeconds, dictation]);

  const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const ready = words >= task.min_words;

  return (
    <section className="lt-card" style={{ "--skill": color } as CSSProperties} aria-labelledby="diag-task" aria-busy={busy}>
      <Progress index={task.index} total={task.total} color={color} label={`${task.skill_label} · facultatif`} />
      <h1 id="diag-task" className="lt-prompt">
        {speaking ? "Expliquez un concept à l’oral" : "Présentez votre discipline par écrit"}
      </h1>
      <p className="lt-task" lang="en">
        <Icon name={speaking ? "mic" : "pen"} className="icon icon-sm" /> {task.prompt}
      </p>

      {speaking && (
        <div className="lt-speak">
          <button
            type="button"
            className={`lt-mic${dictation.listening ? " is-on" : ""}`}
            onClick={() => (dictation.listening ? dictation.stop() : dictation.start("en-GB", textRef.current))}
            disabled={!dictation.supported || busy}
            aria-label={dictation.listening ? "Arrêter l’enregistrement" : "Parler"}
          >
            <Icon name={dictation.listening ? "stop" : "mic"} />
          </button>
          <div>
            <strong>{dictation.listening ? "Je vous écoute…" : "Appuyez et parlez en anglais"}</strong>
            <span>
              {clock(seconds)} / {clock(maxSeconds)} · la transcription s’affiche ci-dessous et reste modifiable.
            </span>
            <span className="lt-timebar" aria-hidden="true">
              <i style={{ width: `${Math.min(100, (seconds / maxSeconds) * 100)}%` }} />
            </span>
          </div>
          {!dictation.supported && (
            <p className="form-error">La reconnaissance vocale demande Chrome ou Edge : vous pouvez aussi écrire votre réponse.</p>
          )}
          {dictation.error && <p className="form-error">{dictation.error}</p>}
        </div>
      )}

      <label className="field lt-answer">
        {speaking ? "Transcription de votre réponse" : "Votre texte"}
        <textarea
          className="textarea"
          lang="en"
          rows={speaking ? 5 : 8}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={speaking ? "Your spoken answer will appear here…" : "Write your text in English…"}
          disabled={busy}
          spellCheck={false}
        />
      </label>
      <div className="lt-words" aria-live="polite">
        <span className="lt-words-bar" aria-hidden="true">
          <i className={ready ? "is-ok" : undefined} style={{ width: `${Math.min(100, (words / task.min_words) * 100)}%` }} />
        </span>
        <span className={ready ? "is-ok" : undefined}>
          {ready && <Icon name="check" className="icon icon-sm" />} {words} / {task.min_words} mots minimum
        </span>
      </div>
      <div className="lt-actions">
        <button type="button" className="btn btn-text" disabled={busy} onClick={() => onSubmit("")}>
          Passer cette épreuve
        </button>
        <button
          type="button"
          className="btn lt-send"
          disabled={busy || !ready}
          onClick={() => {
            dictation.stop();
            onSubmit(text);
          }}
        >
          {busy && <span className="spinner" aria-hidden="true" />}
          {busy ? "Évaluation par l’IA…" : "Envoyer"} <Icon name="send" />
        </button>
      </div>
    </section>
  );
}
