import { lazy, Suspense } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { AppShell } from "../components/AppShell";
import { JourneySteps } from "../components/JourneySteps";
import { Badge, CefrBadge, ChartCard, EmptyState, Skeleton } from "../components/ui";
import { agentIcon } from "../data/agents";
import { nextLevel } from "../lib/profile";
import { SKILL_COLORS, SKILL_LABELS } from "../lib/skills";
import { useApp } from "../state/AppContext";

export { SKILL_LABELS };

// Recharts n'est chargé qu'à l'affichage du graphique.
const SkillBarsChart = lazy(() => import("../components/charts/ProgressCharts").then((m) => ({ default: m.SkillBarsChart })));

const CEFR_HINT: Record<string, string> = {
  A2: "Bases à consolider avant d’enseigner en anglais.",
  B1: "Vous pouvez assurer une séance simple ; la précision et l’interaction restent à travailler.",
  B2: "Vous pouvez enseigner en anglais ; visez la nuance et l’aisance à l’oral.",
  C1: "Niveau très solide pour l’enseignement et la recherche internationale.",
};

export function RoadmapPage() {
  const { profile, user, updateProfile, audienceLabel, domainLabel, openAccount } = useApp();
  const navigate = useNavigate();
  const diag = profile?.diagnostic;

  function startModule(agent: string) {
    updateProfile({ journeyStep: "train", preferredAgent: agent });
    navigate("/formation");
  }

  if (!diag) {
    return (
      <AppShell>
        <div className="jr">
          <section className="jr-card">
            <JourneySteps current={3} />
            <h1 className="jr-title">Pas encore de feuille de route</h1>
            <EmptyState
              icon="clipboardCheck"
              title="Votre niveau et votre plan apparaîtront ici"
              action={
                <Link to="/diagnostic" className="btn btn-primary">
                  Passer le test <Icon name="arrowRight" className="icon icon-sm" />
                </Link>
              }
            >
              Le test de positionnement prend environ 6 minutes.
            </EmptyState>
          </section>
        </div>
      </AppShell>
    );
  }

  const skills = Object.keys(SKILL_LABELS);
  const points = skills.map((id) => ({
    id,
    label: SKILL_LABELS[id],
    score: Math.round(diag.skill_scores[id] ?? 0),
    color: SKILL_COLORS[id],
  }));
  const target = nextLevel(diag.cefr);
  const review = diag.review ?? [];
  const correct = review.filter((r) => r.correct).length;

  return (
    <AppShell>
      <div className="rm">
        <header className="rm-head">
          <JourneySteps current={3} />
          <p className="overline">{[audienceLabel(profile?.audience), domainLabel(profile?.domain)].filter(Boolean).join(" · ")}</p>
          <h1 id="roadmap-title" className="jr-title">
            Votre diagnostic
          </h1>
        </header>

        <section className="rm-level" aria-labelledby="roadmap-title">
          <div className="rm-level-main">
            <p className="overline">Niveau indicatif</p>
            <div className="rm-level-row">
              <CefrBadge level={diag.cefr} size="lg" />
              {target && (
                <span className="rm-target">
                  <Icon name="arrowRight" className="icon icon-sm" /> objectif <strong>{target}</strong>
                </span>
              )}
            </div>
            <p className="rm-hint">{CEFR_HINT[diag.cefr] ?? ""}</p>
          </div>
          <dl className="rm-scores">
            <div>
              <dt>Score global</dt>
              <dd className="tabular">
                {diag.score}
                <small> / 100</small>
              </dd>
            </div>
            {review.length > 0 && (
              <div>
                <dt>Bonnes réponses</dt>
                <dd className="tabular">
                  {correct}
                  <small> / {review.length}</small>
                </dd>
              </div>
            )}
          </dl>
          {!user && (
            <p className="rm-guest">
              <Icon name="info" className="icon icon-sm" />
              <span>
                Mode invité : ce résultat reste dans ce navigateur.{" "}
                <button type="button" className="link-btn" onClick={() => openAccount("register")}>
                  Créer un compte
                </button>{" "}
                pour le conserver et suivre votre progression.
              </span>
            </p>
          )}
        </section>

        <div className="rm-grid">
          <section className="tile">
            <ChartCard
              title="Par compétence"
              caption="Score sur 100, niveau estimé entre parenthèses"
              summary={points.map((p) => `${p.label} : ${p.score}${diag.skill_levels?.[p.id] ? ` (${diag.skill_levels[p.id]})` : ""}`).join(" ; ")}
              table={{
                columns: ["Compétence", "Score", "Niveau"],
                rows: points.map((p) => [p.label, p.score, diag.skill_levels?.[p.id] ?? "—"]),
              }}
            >
              <Suspense fallback={<Skeleton height={200} radius={12} />}>
                <SkillBarsChart
                  data={points.map((p) => ({
                    ...p,
                    label: diag.skill_levels?.[p.id] ? `${p.label} (${diag.skill_levels[p.id]})` : p.label,
                  }))}
                />
              </Suspense>
            </ChartCard>
            <div className="rm-sw">
              <div>
                <h3>Forces</h3>
                <ul>
                  {diag.strengths.map((s) => (
                    <li key={s}>
                      <Icon name="circleCheck" className="icon icon-sm rm-ok" /> {SKILL_LABELS[s] ?? s}
                    </li>
                  ))}
                  {!diag.strengths.length && <li className="muted">—</li>}
                </ul>
              </div>
              <div>
                <h3>À renforcer</h3>
                <ul>
                  {diag.weaknesses.map((s) => (
                    <li key={s}>
                      <Icon name="target" className="icon icon-sm rm-todo" /> {SKILL_LABELS[s] ?? s}
                    </li>
                  ))}
                  {!diag.weaknesses.length && <li className="muted">—</li>}
                </ul>
              </div>
            </div>
          </section>

          <section className="tile" aria-labelledby="rm-plan-title">
            <p className="overline">Étape suivante</p>
            <h2 id="rm-plan-title" className="tile-title">
              Plan recommandé
            </h2>
            <ol className="path-list">
              {diag.roadmap.map((module, i) => (
                <li key={module.agent} className="path-step">
                  <span className="path-index tabular">{String(i + 1).padStart(2, "0")}</span>
                  <span className="path-icon" aria-hidden="true">
                    <Icon name={agentIcon(module.agent)} />
                  </span>
                  <span className="path-copy">
                    <strong>{module.title}</strong>
                    <small>{module.minutes} min · module court</small>
                  </span>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => startModule(module.agent)}>
                    Commencer <span className="sr-only">: {module.title}</span>
                    <Icon name="arrowRight" className="icon icon-sm" />
                  </button>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {review.length > 0 && (
          <section className="rm-review" aria-labelledby="review-title">
            <div className="rm-review-head">
              <h2 id="review-title" className="tile-title">
                Corrigé détaillé
              </h2>
              <span className="muted tabular">
                {correct} juste(s) · {review.length - correct} à revoir
              </span>
            </div>
            <ol className="rm-review-list">
              {review.map((item, i) => (
                <li key={i}>
                  <details>
                    <summary>
                      <span className="rm-review-index tabular">{i + 1}</span>
                      <Badge tone={item.correct ? "success" : "danger"} icon={item.correct ? "check" : "x"}>
                        {item.correct ? "Juste" : "À revoir"}
                      </Badge>
                      <span className="rm-review-prompt">{item.prompt}</span>
                      <Badge>{item.level}</Badge>
                      <Icon name="chevronDown" className="icon icon-sm rm-chevron" />
                    </summary>
                    <div className="rm-review-body">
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

        <div className="rm-actions">
          <button type="button" className="btn btn-primary btn-lg" onClick={() => startModule(diag.roadmap[0]?.agent ?? "speaking")}>
            Entrer dans l’espace de formation <Icon name="arrowRight" className="icon icon-sm" />
          </button>
          <Link to="/diagnostic" className="btn btn-secondary btn-lg">
            <Icon name="refresh" className="icon icon-sm" /> Refaire le test
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
