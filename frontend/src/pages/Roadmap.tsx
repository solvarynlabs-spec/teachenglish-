import { Link, useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { LearningPathView } from "../components/LearningPath";
import { ReportButton } from "../components/ReportButton";
import { AppShell } from "../components/AppShell";
import { CRITERIA_LABELS, SKILL_LABELS, SKILL_ORDER } from "../data/skills";
import { useApp } from "../state/AppContext";

const CEFR_HINT: Record<string, string> = {
  A1: "Premiers pas : commencez par les bases de la grammaire et du vocabulaire courant.",
  A2: "Bases à consolider avant d’enseigner en anglais.",
  B1: "Vous pouvez assurer une séance simple ; la précision et l’interaction restent à travailler.",
  B2: "Vous pouvez enseigner en anglais ; visez la nuance et l’aisance à l’oral.",
  C1: "Niveau très solide pour l’enseignement et la recherche internationale.",
};

export function RoadmapPage() {
  const { profile, user, updateProfile, audienceLabel, domainLabel } = useApp();
  const navigate = useNavigate();
  const diag = profile?.diagnostic;

  function startModule(agent: string) {
    updateProfile({ journeyStep: "train", preferredAgent: agent });
    navigate("/formation");
  }

  if (!diag) {
    return (
      <AppShell>
        <div className="panel-page">
          <section className="panel glass rise">
            <h1>Pas encore de feuille de route</h1>
            <p className="muted">Passez le test de positionnement pour obtenir votre niveau et votre plan.</p>
            <div className="cta-row">
              <Link to="/diagnostic" className="btn btn-primary">
                Passer le test <Icon name="arrowRight" />
              </Link>
            </div>
          </section>
        </div>
      </AppShell>
    );
  }

  const details = diag.details ?? null;
  const notAssessed = details?.not_assessed ?? [];
  const skills = SKILL_ORDER.filter((s) => s in diag.skill_scores || notAssessed.includes(s));
  const levels = diag.skill_levels ?? details?.skill_levels ?? {};

  return (
    <AppShell>
      <div className="roadmap">
        <section className="roadmap-hero glass rise" aria-labelledby="roadmap-title">
          <div>
            <p className="eyebrow">Étape 3 sur 4 · Feuille de route</p>
            <h1 id="roadmap-title">Votre diagnostic</h1>
            <p className="muted">
              {[audienceLabel(profile?.audience), domainLabel(profile?.domain)].filter(Boolean).join(" · ")}
            </p>
          </div>
          <div className="score-board">
            <div className="score-cefr">
              <span>Niveau indicatif</span>
              <strong>{diag.cefr}</strong>
            </div>
            <div className="score-pct">
              <span>Score</span>
              <strong>{diag.score} %</strong>
            </div>
          </div>
          <p className="cefr-hint">{CEFR_HINT[diag.cefr] ?? ""}</p>
          <p className="estimate-note">
            <Icon name="shield" className="icon icon-sm" /> Estimation indicative fondée sur ce test : ce n’est pas un niveau
            CECRL certifié.
          </p>
          {!user && (
            <p className="save-hint">
              Mode invité : ce résultat reste dans ce navigateur.{" "}
              <span className="muted">Créez un compte (en haut à droite) pour le conserver et suivre votre progression.</span>
            </p>
          )}
        </section>

        <section className="roadmap-grid">
          <article className="glass card">
            <h2 className="card-title">Par compétence</h2>
            <ul className="skill-list">
              {skills.map((skill) => {
                const score = diag.skill_scores[skill] ?? 0;
                if (!(skill in diag.skill_scores)) {
                  return (
                    <li key={skill} className="skill-skipped">
                      <div className="skill-row">
                        <span>{SKILL_LABELS[skill] ?? skill}</span>
                        <span className="badge">Non évalué</span>
                      </div>
                    </li>
                  );
                }
                return (
                  <li key={skill}>
                    <div className="skill-row">
                      <span>{SKILL_LABELS[skill] ?? skill}</span>
                      <span className="skill-value">
                        {levels[skill] && <span className="badge">{levels[skill]}</span>} {score} %
                      </span>
                    </div>
                    <div className={`meter skill-meter skill-${skill}`} aria-hidden="true">
                      <span style={{ width: `${score}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="strengths">
              <div>
                <h3>Forces</h3>
                <ul>
                  {diag.strengths.map((s) => (
                    <li key={s}>
                      <Icon name="check" className="icon icon-sm" /> {SKILL_LABELS[s] ?? s}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3>À renforcer</h3>
                <ul>
                  {diag.weaknesses.map((s) => (
                    <li key={s}>
                      <Icon name="arrowRight" className="icon icon-sm" /> {SKILL_LABELS[s] ?? s}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </article>

          <article className="glass card">
            {details?.recommendations && details.recommendations.length > 0 && (
              <>
                <h2 className="card-title">Objectifs recommandés</h2>
                <ul className="reco-list">
                  {details.recommendations.map((r) => (
                    <li key={r.skill}>
                      <Icon name="target" className="icon icon-sm" />
                      <span>
                        <strong>{SKILL_LABELS[r.skill] ?? r.skill}</strong>
                        <span className="muted">{r.text}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <h2 className="card-title">Pratique avec les agents IA</h2>
            <ol className="module-list">
              {diag.roadmap.map((module, i) => (
                <li key={module.agent}>
                  <button type="button" className="module-card" onClick={() => startModule(module.agent)}>
                    <span className="module-step">Étape {i + 1}</span>
                    <strong>{module.title}</strong>
                    <span className="muted">{module.minutes} min · module court</span>
                    <Icon name="arrowRight" className="icon module-arrow" />
                  </button>
                </li>
              ))}
            </ol>
          </article>
        </section>

        <section className="glass card path-card" aria-labelledby="path-title">
          <h2 id="path-title" className="card-title">
            Votre parcours personnalisé
          </h2>
          <p className="muted small">
            Modules et leçons classés selon votre test, vos objectifs, votre profil et votre progression.
          </p>
          <LearningPathView />
        </section>

        {details?.feedback && Object.keys(details.feedback).length > 0 && (
          <section className="roadmap-grid">
            {(["writing", "speaking"] as const).map((skill) => {
              const fb = details.feedback?.[skill];
              if (!fb) return null;
              return (
                <article key={skill} className="glass card production-card">
                  <h2 className="card-title">
                    {SKILL_LABELS[skill]} <span className="badge">{fb.level}</span>
                  </h2>
                  <p className="ai-label">
                    <Icon name="sparkle" className="icon icon-sm" /> Évaluation générée par l’IA
                  </p>
                  <div className="criteria-row">
                    {Object.entries(fb.criteria).map(([name, level]) => (
                      <span key={name} className="criterion">
                        <small>{CRITERIA_LABELS[name] ?? name}</small>
                        <strong>{level}</strong>
                      </span>
                    ))}
                  </div>
                  {fb.feedback && <p lang="en">{fb.feedback}</p>}
                  <ReportButton source="diagnostic" excerpt={[`${skill} ${fb.level}`, fb.feedback, ...fb.tips].join("\n")} />
                  {fb.tips.length > 0 && (
                    <ul className="tips-list" lang="en">
                      {fb.tips.map((tip) => (
                        <li key={tip}>{tip}</li>
                      ))}
                    </ul>
                  )}
                </article>
              );
            })}
          </section>
        )}

        {diag.review && diag.review.length > 0 && (
          <section className="glass card review" aria-labelledby="review-title">
            <h2 id="review-title" className="card-title">
              Corrigé détaillé
            </h2>
            <ol className="review-list">
              {diag.review.map((item, i) => (
                <li key={i}>
                  <details>
                    <summary>
                      <span className={`badge ${item.correct ? "badge-success" : "badge-danger"}`}>
                        {item.correct ? "Juste" : "À revoir"}
                      </span>
                      <span className="review-prompt">{item.prompt}</span>
                      <span className="badge">{item.level}</span>
                    </summary>
                    <div className="review-body">
                      {item.passage && (
                        <blockquote className="diag-passage" lang="en">
                          {item.passage}
                        </blockquote>
                      )}
                      {item.script && (
                        <p className="review-script">
                          <span className="muted">Transcription de l’extrait : </span>
                          <span lang="en">{item.script}</span>
                        </p>
                      )}
                      {!item.correct && (
                        <p>
                          <span className="muted">Votre réponse : </span>
                          {item.your_answer}
                        </p>
                      )}
                      <p>
                        <span className="muted">Réponse attendue : </span>
                        <strong>{item.correct_answer}</strong>
                      </p>
                      <p className="muted">{item.explanation}</p>
                    </div>
                  </details>
                </li>
              ))}
            </ol>
          </section>
        )}

        <div className="cta-row roadmap-actions">
          <button type="button" className="btn btn-primary btn-lg" onClick={() => startModule(diag.roadmap[0]?.agent ?? "speaking")}>
            Entrer dans l’espace de formation <Icon name="arrowRight" />
          </button>
          <Link to="/diagnostic" className="btn btn-ghost btn-lg">
            Refaire le test
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
