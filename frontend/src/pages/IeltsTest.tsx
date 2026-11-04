import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AppShell } from "../components/AppShell";
import { Icon } from "../components/Icon";
import { api } from "../lib/api";
import {
  CRITERIA_LABEL,
  MODULE_LABEL,
  SKILLS,
  SKILL_META,
  cefrForBand,
  formatBand,
  rememberGuestResult,
  useScriptPlayer,
} from "../lib/ielts";
import { useDictation, useSpeechSynthesis } from "../lib/speech";
import { useApp } from "../state/AppContext";
import type { IeltsAttempt, IeltsModule, IeltsPlacementResult } from "../types";

const ATTEMPT_KEY = "teachinenglish_ielts_attempt";
const MAX_PLAYS = 2;

function countWords(text: string) {
  return (text.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) ?? []).length;
}

export function IeltsTestPage() {
  const [attempt, setAttempt] = useState<IeltsAttempt | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [restoring, setRestoring] = useState(true);

  // Reprise d'un test en cours après un rechargement de la page.
  useEffect(() => {
    let id: string | null = null;
    try {
      id = sessionStorage.getItem(ATTEMPT_KEY);
    } catch {
      /* ignore */
    }
    if (!id) {
      setRestoring(false);
      return;
    }
    api
      .ieltsAttempt(id)
      .then((a) => setAttempt(a.phase === "done" ? null : a))
      .catch(() => undefined)
      .finally(() => setRestoring(false));
  }, []);

  const apply = useCallback((next: IeltsAttempt) => {
    setAttempt(next);
    try {
      if (next.phase === "done") sessionStorage.removeItem(ATTEMPT_KEY);
      else sessionStorage.setItem(ATTEMPT_KEY, next.attempt_id);
    } catch {
      /* ignore */
    }
    if (next.result && !next.result.saved_id) rememberGuestResult(next.result);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const run = useCallback(
    async (action: () => Promise<IeltsAttempt>, fallback: string) => {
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

  return (
    <AppShell>
      <div className="ielts-page">
        {restoring ? (
          <p className="muted">Chargement…</p>
        ) : !attempt ? (
          <TestIntro busy={busy} onStart={(m) => run(() => api.ieltsStart(m), "Impossible de démarrer le test.")} />
        ) : attempt.phase === "questions" && attempt.question ? (
          <QuestionStep
            key={attempt.question.id}
            attempt={attempt}
            busy={busy}
            onAnswer={(choice) =>
              run(
                () => api.ieltsAnswer(attempt.attempt_id, attempt.question!.id, choice),
                "Réponse non enregistrée. Réessayez."
              )
            }
          />
        ) : attempt.phase === "writing" || attempt.phase === "speaking" ? (
          <ProductionStep
            key={attempt.phase}
            attempt={attempt}
            busy={busy}
            onSubmit={(text) =>
              run(
                () => api.ieltsProduction(attempt.attempt_id, attempt.phase as "writing" | "speaking", text),
                "L'évaluation a échoué. Réessayez."
              )
            }
          />
        ) : attempt.result ? (
          <ResultView result={attempt.result} onRestart={() => setAttempt(null)} />
        ) : null}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </AppShell>
  );
}

/* ---------- Introduction ---------- */

function TestIntro({ busy, onStart }: { busy: boolean; onStart: (module: IeltsModule) => void }) {
  const [module, setModule] = useState<IeltsModule>("academic");
  const tts = useSpeechSynthesis();
  return (
    <>
      <section className="photo-banner page-hero ielts-hero">
        <img src="/static/img/campus/universite-tlemcen.jpg" alt="Université de Tlemcen" decoding="async" />
        <div className="photo-banner-copy">
          <span className="badge badge-accent">Agent de positionnement</span>
          <h1>Test de niveau IELTS</h1>
          <p>
            Environ 20 minutes. L’agent mesure vos 4 compétences et règle ensuite le niveau des agents Listening,
            Reading, Writing et Speaking.
          </p>
        </div>
        <span className="photo-credit">Photo : Riad Salih · CC BY 4.0</span>
      </section>

      <div className="ielts-intro-grid">
        <section className="panel-card">
          <h2>Choisissez votre module</h2>
          <div className="module-choice" role="radiogroup" aria-label="Module IELTS">
            {(["academic", "general"] as IeltsModule[]).map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={module === m}
                className="module-card"
                onClick={() => setModule(m)}
              >
                <Icon name={m === "academic" ? "grad" : "globe"} />
                <strong>{MODULE_LABEL[m]}</strong>
                <span className="muted">
                  {m === "academic"
                    ? "Études supérieures, admission à l’université, inscription professionnelle."
                    : "Travail, formation professionnelle et immigration."}
                </span>
              </button>
            ))}
          </div>
          <button type="button" className="btn btn-primary btn-lg" disabled={busy} onClick={() => onStart(module)}>
            {busy ? "Préparation…" : "Commencer le test"} <Icon name="arrowRight" />
          </button>
        </section>

        <section className="panel-card">
          <h2>Déroulement</h2>
          <ol className="ielts-steps">
            <li>
              <Icon name="volume" /> <strong>Listening</strong> · 4 enregistrements, 2 écoutes maximum
            </li>
            <li>
              <Icon name="book" /> <strong>Reading</strong> · 4 textes courts
            </li>
            <li>
              <Icon name="pen" /> <strong>Writing</strong> · un texte de 120 mots, noté par l’agent
            </li>
            <li>
              <Icon name="mic" /> <strong>Speaking</strong> · une minute à l’oral, transcrite puis notée
            </li>
          </ol>
          <p className="muted small">
            Les questions s’adaptent à vos réponses. Les épreuves Writing et Speaking peuvent être passées : le band est
            alors estimé.
          </p>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={!tts.supported}
            onClick={() => tts.speak("Hello! If you can hear this sentence, your audio is working.")}
          >
            <Icon name="volume" /> Tester le son
          </button>
          {!tts.supported && <p className="form-error">Votre navigateur ne lit pas l’audio : utilisez Chrome ou Edge.</p>}
        </section>
      </div>
    </>
  );
}

/* ---------- Questions Listening / Reading ---------- */

function QuestionStep({
  attempt,
  busy,
  onAnswer,
}: {
  attempt: IeltsAttempt;
  busy: boolean;
  onAnswer: (choiceId: string) => void;
}) {
  const question = attempt.question!;
  const player = useScriptPlayer();
  const listening = question.skill === "listening";
  const meta = SKILL_META[question.skill];
  const [selected, setSelected] = useState<string | null>(null);

  return (
    <section className="panel-card ielts-question rise">
      <div className="ielts-progress">
        <span>
          <Icon name={meta.icon} className="icon icon-sm" /> {meta.label}
        </span>
        <span className="muted">
          Question {question.index} / {question.total}
        </span>
      </div>
      <div className="progress-track" aria-hidden="true">
        <span style={{ width: `${((question.index - 1) / question.total) * 100}%` }} />
      </div>

      {listening && question.script && (
        <div className="listen-box">
          <button
            type="button"
            className="listen-play"
            disabled={!player.supported || (player.plays >= MAX_PLAYS && !player.playing)}
            onClick={() => (player.playing ? player.stop() : player.play(question.script!, 0.95))}
            aria-label={player.playing ? "Arrêter l’écoute" : "Écouter l’enregistrement"}
          >
            <Icon name={player.playing ? "stop" : "play"} />
          </button>
          <div>
            <strong>{player.playing ? "Écoute en cours…" : "Écoutez l’enregistrement"}</strong>
            <span className="muted">
              {Math.max(0, MAX_PLAYS - player.plays)} écoute(s) restante(s)
            </span>
          </div>
          {player.playing && (
            <span className="wave" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </span>
          )}
        </div>
      )}
      {!listening && question.passage && (
        <blockquote className="reading-passage" lang="en">
          {question.passage}
        </blockquote>
      )}

      <h2 className="ielts-prompt" lang="en">
        {question.prompt}
      </h2>
      <div className="ielts-choices" role="radiogroup">
        {question.choices.map((choice, i) => (
          <button
            key={choice.id}
            type="button"
            role="radio"
            aria-checked={selected === choice.id}
            className="ielts-choice"
            disabled={busy}
            onClick={() => setSelected(choice.id)}
            lang="en"
          >
            <span className="choice-key">{String.fromCharCode(65 + i)}</span>
            {choice.text}
          </button>
        ))}
      </div>
      <div className="ielts-actions">
        <button
          type="button"
          className="btn btn-primary"
          disabled={!selected || busy}
          onClick={() => {
            player.stop();
            if (selected) onAnswer(selected);
          }}
        >
          Valider <Icon name="arrowRight" />
        </button>
      </div>
    </section>
  );
}

/* ---------- Writing / Speaking ---------- */

function ProductionStep({
  attempt,
  busy,
  onSubmit,
}: {
  attempt: IeltsAttempt;
  busy: boolean;
  onSubmit: (text: string) => void;
}) {
  const task = attempt.task!;
  const speaking = task.skill === "speaking";
  const meta = SKILL_META[task.skill];
  const [text, setText] = useState("");
  const words = countWords(text);
  const tts = useSpeechSynthesis();
  const textRef = useRef(text);
  textRef.current = text;
  const dictation = useDictation(setText);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (!dictation.listening) return;
    const timer = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [dictation.listening]);

  function toggleMic() {
    if (dictation.listening) dictation.stop();
    else {
      tts.stop();
      dictation.start("en-GB", textRef.current);
    }
  }

  return (
    <section className="panel-card ielts-question rise">
      <div className="ielts-progress">
        <span>
          <Icon name={meta.icon} className="icon icon-sm" /> {meta.label}
        </span>
        <span className="muted">{speaking ? "Épreuve 4 / 4" : "Épreuve 3 / 4"}</span>
      </div>
      <div className="task-card" lang="en">
        <p>{task.prompt}</p>
        {speaking && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => tts.speak(task.prompt)} lang="fr">
            <Icon name="volume" /> Écouter la consigne
          </button>
        )}
      </div>

      {speaking ? (
        <div className="speak-box">
          <button
            type="button"
            className={`mic-big${dictation.listening ? " is-on" : ""}`}
            onClick={toggleMic}
            disabled={!dictation.supported || busy}
            aria-label={dictation.listening ? "Arrêter l’enregistrement" : "Parler"}
          >
            <Icon name={dictation.listening ? "stop" : "mic"} />
          </button>
          <div>
            <strong>{dictation.listening ? "Je vous écoute…" : "Appuyez et parlez en anglais"}</strong>
            <span className="muted">
              {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")} · la transcription apparaît ci-dessous
              et reste modifiable.
            </span>
          </div>
          {!dictation.supported && (
            <p className="form-error">La reconnaissance vocale demande Chrome ou Edge : vous pouvez aussi écrire votre réponse.</p>
          )}
          {dictation.error && <p className="form-error">{dictation.error}</p>}
        </div>
      ) : null}

      <label className="field">
        <span>{speaking ? "Transcription de votre réponse" : "Votre réponse"}</span>
        <textarea
          className="textarea"
          lang="en"
          rows={speaking ? 6 : 10}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={speaking ? "Your spoken answer will appear here…" : "Write your answer in English…"}
          spellCheck={false}
          disabled={busy}
        />
      </label>
      <div className="ielts-actions">
        <span className={`word-count${words >= task.min_words ? " ok" : ""}`}>{words} mots</span>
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
          {busy ? "L’agent évalue votre réponse…" : "Envoyer à l’agent"} <Icon name="send" />
        </button>
      </div>
    </section>
  );
}

/* ---------- Résultat ---------- */

function ResultView({ result, onRestart }: { result: IeltsPlacementResult; onRestart: () => void }) {
  const { user, openAccount } = useApp();
  const [showReview, setShowReview] = useState(false);
  const ordered = useMemo(() => SKILLS.map((s) => ({ skill: s, band: result.bands[s] })), [result]);

  return (
    <div className="ielts-result rise">
      <section className="result-hero">
        <div className="band-ring" style={{ ["--p" as string]: `${(result.overall / 9) * 100}%` }}>
          <strong>{formatBand(result.overall)}</strong>
          <span>Overall band</span>
        </div>
        <div>
          <span className="badge badge-accent">{MODULE_LABEL[result.module]}</span>
          <h1>Votre niveau IELTS estimé</h1>
          <p className="muted">
            Équivalent CECRL : <strong>{cefrForBand(result.overall)}</strong>. Les 4 agents s’adaptent désormais à ce
            niveau, compétence par compétence.
          </p>
          <div className="hero-actions">
            <Link to={`/ielts/${result.weakest}`} className="btn btn-primary">
              S’entraîner en {SKILL_META[result.weakest].label} <Icon name="arrowRight" />
            </Link>
            <Link to="/ielts" className="btn btn-ghost">
              Mon espace IELTS
            </Link>
          </div>
          {!user && (
            <p className="guest-note">
              Résultat gardé dans ce navigateur.{" "}
              <button type="button" className="btn-link" onClick={() => openAccount("register")}>
                Créez un compte
              </button>{" "}
              pour le conserver et suivre vos progrès.
            </p>
          )}
        </div>
      </section>

      <div className="skill-bands">
        {ordered.map(({ skill, band }) => (
          <Link key={skill} to={`/ielts/${skill}`} className={`skill-band skill-${skill}`}>
            <Icon name={SKILL_META[skill].icon} />
            <span>{SKILL_META[skill].label}</span>
            <strong>{formatBand(band)}</strong>
            <span className="band-bar" aria-hidden="true">
              <i style={{ width: `${(band / 9) * 100}%` }} />
            </span>
            {result.estimated.includes(skill) && <small className="muted">estimé</small>}
          </Link>
        ))}
      </div>

      {(["writing", "speaking"] as const).map((skill) => {
        const fb = result.feedback[skill];
        if (!fb) return null;
        return (
          <section key={skill} className="panel-card feedback-card">
            <h2>
              <Icon name={SKILL_META[skill].icon} /> Retour de l’agent · {SKILL_META[skill].label}
            </h2>
            <div className="criteria">
              {Object.entries(fb.criteria).map(([name, band]) => (
                <span key={name} className="criterion">
                  <small>{CRITERIA_LABEL[name] ?? name}</small>
                  <strong>{formatBand(band)}</strong>
                </span>
              ))}
            </div>
            <p lang="en">{fb.feedback}</p>
            {fb.tips.length > 0 && (
              <ul className="tips" lang="en">
                {fb.tips.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            )}
          </section>
        );
      })}

      <section className="panel-card">
        <h2>Votre plan d’entraînement</h2>
        <ol className="focus-list">
          {result.focus.map((f) => (
            <li key={f.skill}>
              <Icon name={SKILL_META[f.skill].icon} />
              <div>
                <strong>
                  {SKILL_META[f.skill].label} · band {formatBand(f.band)}
                </strong>
                <span className="muted" lang="en">
                  {f.advice}
                </span>
              </div>
              <Link to={`/ielts/${f.skill}`} className="btn btn-ghost btn-sm">
                {SKILL_META[f.skill].agentName}
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <section className="panel-card">
        <button type="button" className="btn btn-text" onClick={() => setShowReview((v) => !v)} aria-expanded={showReview}>
          <Icon name={showReview ? "chevronDown" : "chevronRight"} /> Corrigé des questions ({result.review.length})
        </button>
        {showReview && (
          <ol className="review-list">
            {result.review.map((r, i) => (
              <li key={i} className={r.correct ? "ok" : "ko"}>
                <span className="muted small">
                  {SKILL_META[r.skill].label} · band {formatBand(r.band)}
                </span>
                <strong lang="en">{r.prompt}</strong>
                <span lang="en">
                  {r.correct ? "✓" : "✗"} {r.your_answer}
                  {!r.correct && ` → ${r.correct_answer}`}
                </span>
                <span className="muted" lang="en">
                  {r.explanation}
                </span>
                {r.script && (
                  <details>
                    <summary>Transcription</summary>
                    <p lang="en">{r.script}</p>
                  </details>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>

      <button type="button" className="btn btn-ghost" onClick={onRestart}>
        <Icon name="refresh" /> Repasser le test
      </button>
    </div>
  );
}
