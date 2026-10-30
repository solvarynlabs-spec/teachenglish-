import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Icon, type IconName } from "../components/Icon";
import { AppShell } from "../components/AppShell";
import { JourneySteps } from "../components/JourneySteps";
import { Badge } from "../components/ui";
import { api } from "../lib/api";
import { useApp } from "../state/AppContext";
import type { AttemptState } from "../types";

const KEYS = ["a", "b", "c", "d"];

const FACTS: { icon: IconName; title: string; text: string }[] = [
  { icon: "listChecks", title: "12 questions", text: "réparties sur 4 compétences : cours magistral, vocabulaire, interaction, recherche." },
  { icon: "trendingUp", title: "Adaptatif", text: "la difficulté s’ajuste à vos réponses, de A2 à C1." },
  { icon: "clock", title: "~6 minutes", text: "sans retour en arrière. Le corrigé détaillé s’affiche à la fin." },
];

/** Ne pas intercepter les touches tapées dans un champ (palette de commandes, etc.). */
function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  return !!el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
}

export function DiagnosticPage() {
  const { recordDiagnostic, profile, audienceLabel, domainLabel } = useApp();
  const navigate = useNavigate();
  const [attempt, setAttempt] = useState<AttemptState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const start = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      setAttempt(await api.startDiagnostic());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impossible de démarrer le test.");
    } finally {
      setBusy(false);
    }
  }, []);

  const choose = useCallback(
    async (choiceId: string) => {
      if (!attempt?.question || busy) return;
      setBusy(true);
      setError("");
      try {
        const next = await api.answerDiagnostic(attempt.attempt_id, attempt.question.id, choiceId);
        if (next.result) {
          recordDiagnostic(next.result);
          navigate("/feuille-de-route");
        } else {
          setAttempt(next);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Réponse non enregistrée. Réessayez.");
      } finally {
        setBusy(false);
      }
    },
    [attempt, busy, navigate, recordDiagnostic]
  );

  // Raccourcis clavier : A / B / C ou 1 / 2 / 3
  useEffect(() => {
    const question = attempt?.question;
    if (!question) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented || isTyping(event.target)) return;
      const key = event.key.toLowerCase();
      const index = KEYS.includes(key) ? KEYS.indexOf(key) : Number(key) - 1;
      const choice = question.choices[index];
      if (choice) choose(choice.id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [attempt, choose]);

  const question = attempt?.question;

  if (!question) {
    return (
      <AppShell>
        <div className="jr">
          <section className="jr-card" aria-labelledby="diag-title">
            <Link to="/profil" className="back-link-inline">
              <Icon name="arrowLeft" className="icon icon-sm" /> Profil
            </Link>
            <JourneySteps current={2} />
            <h1 id="diag-title" className="jr-title">
              Évaluons votre anglais didactique
            </h1>
            {profile?.audience && (
              <p className="jr-lead">
                {audienceLabel(profile.audience)} · {domainLabel(profile.domain)}
              </p>
            )}
            <ul className="jr-facts">
              {FACTS.map((f) => (
                <li key={f.title}>
                  <span className="jr-fact-icon" aria-hidden="true">
                    <Icon name={f.icon} />
                  </span>
                  <span>
                    <strong>{f.title}</strong> {f.text}
                  </span>
                </li>
              ))}
            </ul>
            <div className="jr-actions">
              <button type="button" className="btn btn-primary btn-lg" onClick={start} disabled={busy} aria-busy={busy}>
                {busy && <span className="spinner" aria-hidden="true" />}
                Commencer le test <Icon name="arrowRight" className="icon icon-sm" />
              </button>
            </div>
            <p className="form-error" role="alert">
              {error}
            </p>
          </section>
        </div>
      </AppShell>
    );
  }

  const done = question.index - 1;
  return (
    <AppShell focus>
      <div className="jr">
        <section className="dg" aria-labelledby="diag-question" aria-busy={busy}>
          <div className="dg-head">
            <Badge tone="primary">{question.skill_label}</Badge>
            <span className="dg-count tabular">
              Question {question.index} sur {question.total}
            </span>
          </div>
          <div
            className="dg-progress"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={question.total}
            aria-valuenow={done}
            aria-label="Progression du test"
          >
            <span style={{ transform: `scaleX(${done / question.total})` }} />
          </div>

          <h1 id="diag-question" className="diag-prompt dg-prompt" key={question.id}>
            {question.prompt}
          </h1>

          <div className="dg-choices" role="group" aria-labelledby="diag-question">
            {question.choices.map((choice, i) => (
              <button
                key={`${question.id}-${choice.id}`}
                type="button"
                className="dg-choice"
                onClick={() => choose(choice.id)}
                disabled={busy}
                aria-keyshortcuts={`${KEYS[i].toUpperCase()} ${i + 1}`}
              >
                <span className="dg-key" aria-hidden="true">
                  {KEYS[i].toUpperCase()}
                </span>
                <span>{choice.text}</span>
              </button>
            ))}
          </div>
          <p className="dg-hint">
            Astuce : touches <kbd>A</kbd> <kbd>B</kbd> <kbd>C</kbd> du clavier. Aucune correction pendant le test.
          </p>
          <p className="form-error" role="alert">
            {error}
          </p>
        </section>
      </div>
    </AppShell>
  );
}
