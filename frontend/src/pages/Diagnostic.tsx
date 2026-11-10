import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { AppShell } from "../components/AppShell";
import { api } from "../lib/api";
import { useDictation } from "../lib/speech";
import { useApp } from "../state/AppContext";
import type { AttemptState, DiagnosticQuestion, DiagnosticTask } from "../types";

const KEYS = ["a", "b", "c", "d"];
const MAX_PLAYS = 2;
const ATTEMPT_KEY = "teachinenglish_diagnostic_attempt";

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
      <div className="panel-page">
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
          <section className="panel glass rise" aria-labelledby="diag-title">
            <img className="panel-photo" src="/static/img/pages/test-de-niveau.jpg" alt="" decoding="async" />
            <Link to="/profil" className="btn btn-text back-link">
              <Icon name="arrowLeft" /> Profil
            </Link>
            <p className="eyebrow">Étape 2 sur 4 · Test de positionnement</p>
            <h1 id="diag-title">Évaluons votre anglais académique</h1>
            {profile?.audience && (
              <p className="muted">
                {audienceLabel(profile.audience)} · {domainLabel(profile.domain)}
              </p>
            )}
            <ul className="diag-facts">
              <li>
                <strong>15 questions</strong> sur 5 compétences : grammaire, vocabulaire académique, compréhension écrite,
                compréhension orale et expressions d’enseignement.
              </li>
              <li>
                <strong>Expression écrite et orale</strong> : un court texte et une minute à l’oral, évalués par l’IA.
                Ces deux épreuves sont facultatives.
              </li>
              <li>
                <strong>Adaptatif</strong> : la difficulté s’ajuste à vos réponses, de A2 à C1.
              </li>
              <li>
                <strong>10 à 15 minutes</strong>, sans retour en arrière. Le rapport et le corrigé s’affichent à la fin.
              </li>
            </ul>
            <p className="muted small">
              Le résultat est une <strong>estimation</strong> de votre niveau (CECRL), pas une certification officielle.
              Les réponses écrites et orales sont transmises au modèle d’IA de la plateforme pour être évaluées ; aucun
              enregistrement audio n’est conservé, seule la transcription est envoyée.
            </p>
            <div className="cta-row">
              <button type="button" className="btn btn-primary btn-lg" onClick={() => run(api.startDiagnostic, "Impossible de démarrer le test.")} disabled={busy}>
                {busy && <span className="spinner" aria-hidden="true" />}
                Commencer le test <Icon name="arrowRight" />
              </button>
            </div>
          </section>
        )}
        {error && (
          <p className="form-error diag-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </AppShell>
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

  const choose = useCallback(
    (choiceId: string) => {
      if (busy) return;
      audio.stop();
      onChoose(choiceId);
    },
    [audio, busy, onChoose]
  );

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
    <section className="panel glass diag-panel" aria-labelledby="diag-question" aria-busy={busy}>
      <div className="diag-head">
        <span className={`badge skill-badge skill-${question.skill}`}>{question.skill_label}</span>
        <span className="muted">
          Question {question.index} / {question.total}
        </span>
      </div>
      <div
        className="meter"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={question.total}
        aria-valuenow={question.index - 1}
        aria-label="Progression du test"
      >
        <span style={{ width: `${((question.index - 1) / question.total) * 100}%` }} />
      </div>

      {question.script && (
        <div className="diag-listen">
          <button
            type="button"
            className="diag-play"
            onClick={() => (audio.playing ? audio.stop() : audio.play(question.script!))}
            disabled={!audio.supported || (!audio.playing && audio.plays >= MAX_PLAYS)}
            aria-label={audio.playing ? "Arrêter l’écoute" : "Écouter l’enregistrement"}
          >
            <Icon name={audio.playing ? "stop" : "play"} />
          </button>
          <div>
            <strong>{audio.playing ? "Écoute en cours…" : "Écoutez l’extrait, puis répondez"}</strong>
            <span className="muted">
              {audio.supported
                ? `${Math.max(0, MAX_PLAYS - audio.plays)} écoute(s) restante(s)`
                : "Votre navigateur ne lit pas l’audio : utilisez Chrome ou Edge."}
            </span>
          </div>
        </div>
      )}
      {question.passage && (
        <blockquote className="diag-passage" lang="en">
          {question.passage}
        </blockquote>
      )}

      <h1 id="diag-question" className="diag-prompt">
        {question.prompt}
      </h1>

      <div className="diag-choices" role="group" aria-labelledby="diag-question">
        {question.choices.map((choice, i) => (
          <button key={`${question.id}-${choice.id}`} type="button" className="diag-choice" onClick={() => choose(choice.id)} disabled={busy}>
            <span className="diag-key" aria-hidden="true">
              {KEYS[i].toUpperCase()}
            </span>
            <span lang="en">{choice.text}</span>
          </button>
        ))}
      </div>
      <p className="diag-hint muted">Astuce : touches A, B, C du clavier.</p>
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

  return (
    <section className="panel glass diag-panel" aria-labelledby="diag-task" aria-busy={busy}>
      <div className="diag-head">
        <span className={`badge skill-badge skill-${task.skill}`}>{task.skill_label}</span>
        <span className="muted">
          Production {task.index} / {task.total}
        </span>
      </div>
      <h1 id="diag-task" className="diag-prompt">
        {speaking ? "Expliquez un concept à l’oral" : "Présentez votre discipline par écrit"}
      </h1>
      <p className="diag-task-text" lang="en">
        {task.prompt}
      </p>

      {speaking && (
        <div className="diag-speak">
          <button
            type="button"
            className={`diag-mic${dictation.listening ? " is-on" : ""}`}
            onClick={() => (dictation.listening ? dictation.stop() : dictation.start("en-GB", textRef.current))}
            disabled={!dictation.supported || busy}
            aria-label={dictation.listening ? "Arrêter l’enregistrement" : "Parler"}
          >
            <Icon name={dictation.listening ? "stop" : "mic"} />
          </button>
          <div>
            <strong>{dictation.listening ? "Je vous écoute…" : "Appuyez et parlez en anglais"}</strong>
            <span className="muted">
              {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")} / {Math.floor(maxSeconds / 60)}:
              {String(maxSeconds % 60).padStart(2, "0")} · la transcription s’affiche ci-dessous et reste modifiable.
            </span>
          </div>
          {!dictation.supported && (
            <p className="form-error">La reconnaissance vocale demande Chrome ou Edge : vous pouvez aussi écrire votre réponse.</p>
          )}
          {dictation.error && <p className="form-error">{dictation.error}</p>}
        </div>
      )}

      <label className="field">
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
      <div className="diag-actions">
        <span className={`word-count${words >= task.min_words ? " ok" : ""}`}>
          {words} / {task.min_words} mots minimum
        </span>
        <button type="button" className="btn btn-text" disabled={busy} onClick={() => onSubmit("")}>
          Passer cette épreuve
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy || words < task.min_words}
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
