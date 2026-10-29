import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { SiteNav } from "../components/SiteNav";
import { api } from "../lib/api";
import { useApp } from "../state/AppContext";
import type { AttemptState } from "../types";

const KEYS = ["a", "b", "c", "d"];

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
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const key = event.key.toLowerCase();
      const index = KEYS.includes(key) ? KEYS.indexOf(key) : Number(key) - 1;
      const choice = question.choices[index];
      if (choice) choose(choice.id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [attempt, choose]);

  const question = attempt?.question;

  return (
    <div className="page">
      <SiteNav />
      <main id="main" className="panel-page">
        {!question ? (
          <section className="panel glass rise" aria-labelledby="diag-title">
            <Link to="/profil" className="btn btn-text back-link">
              <Icon name="arrowLeft" /> Profil
            </Link>
            <p className="eyebrow">Étape 2 sur 4 · Test de positionnement</p>
            <h1 id="diag-title">Évaluons votre anglais didactique</h1>
            {profile?.audience && (
              <p className="muted">
                {audienceLabel(profile.audience)} · {domainLabel(profile.domain)}
              </p>
            )}
            <ul className="diag-facts">
              <li>
                <strong>12 questions</strong> réparties sur 4 compétences : cours magistral, vocabulaire, interaction,
                recherche.
              </li>
              <li>
                <strong>Adaptatif</strong> : la difficulté s’ajuste à vos réponses, de A2 à C1.
              </li>
              <li>
                <strong>~6 minutes</strong>, sans retour en arrière. Le corrigé détaillé s’affiche à la fin.
              </li>
            </ul>
            <div className="cta-row">
              <button type="button" className="btn btn-primary btn-lg" onClick={start} disabled={busy}>
                {busy && <span className="spinner" aria-hidden="true" />}
                Commencer le test <Icon name="arrowRight" />
              </button>
            </div>
            <p className="form-error" role="alert">
              {error}
            </p>
          </section>
        ) : (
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

            <h1 id="diag-question" className="diag-prompt" key={question.id}>
              {question.prompt}
            </h1>

            <div className="diag-choices" role="group" aria-labelledby="diag-question">
              {question.choices.map((choice, i) => (
                <button
                  key={`${question.id}-${choice.id}`}
                  type="button"
                  className="diag-choice"
                  onClick={() => choose(choice.id)}
                  disabled={busy}
                >
                  <span className="diag-key" aria-hidden="true">
                    {KEYS[i].toUpperCase()}
                  </span>
                  <span>{choice.text}</span>
                </button>
              ))}
            </div>
            <p className="diag-hint muted">Astuce : touches A, B, C du clavier.</p>
            <p className="form-error" role="alert">
              {error}
            </p>
          </section>
        )}
      </main>
    </div>
  );
}
