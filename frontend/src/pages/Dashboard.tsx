import { lazy, Suspense, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { formatDate } from "../components/AccountDialog";
import { AppShell } from "../components/AppShell";
import { Icon, type IconName } from "../components/Icon";
import { BentoGrid, CefrBadge, ChartCard, EmptyState, Skeleton, StatTile, Tile, TileHeader } from "../components/ui";
import { agentIcon } from "../data/agents";
import { api } from "../lib/api";
import { nextLevel } from "../lib/profile";
import { SKILL_COLORS, SKILL_LABELS } from "../lib/skills";
import { useApp } from "../state/AppContext";
import type { CourseSummary, DiagnosticResult, Organization, Progress, Usage } from "../types";

export { nextLevel };

// Recharts n'est chargé qu'à l'affichage des graphiques.
const ScoreTrendChart = lazy(() => import("../components/charts/ProgressCharts").then((m) => ({ default: m.ScoreTrendChart })));
const SkillBarsChart = lazy(() => import("../components/charts/ProgressCharts").then((m) => ({ default: m.SkillBarsChart })));

const TOOLS: { agent: string; title: string; text: string; points: string[]; icon: IconName; cta: string }[] = [
  { agent: "recherche", title: "Recherche & publication", text: "Thèse, abstract, conférence", points: ["Structurer un abstract", "Répondre aux relecteurs", "Préparer la soutenance"], icon: "pen", cta: "Accéder" },
  { agent: "enseignant", title: "Séance amphi", text: "Concevoir un cours en anglais", points: ["Plan de 20–30 min", "Formules de transition", "Mini-évaluation"], icon: "presentation", cta: "Utiliser" },
  { agent: "speaking", title: "Speaking 3D", text: "Coach oral avec dictée", points: ["Ouvrir un cours", "Questions d’étudiants", "Voix du coach"], icon: "mic", cta: "Utiliser" },
  { agent: "quiz", title: "Quiz", text: "Exercices corrigés", points: ["Vocabulaire de discipline", "Signposting", "Feedback immédiat"], icon: "listChecks", cta: "Créer" },
];

const SHORT_DATE = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });

function greeting() {
  const hour = new Date().getHours();
  return hour < 5 || hour >= 18 ? "Bonsoir" : "Bonjour";
}

function ChartFallback() {
  return <Skeleton height={200} radius={12} />;
}

export function DashboardPage() {
  const { user, profile, catalog, domainLabel, audienceLabel, openAccount, updateProfile } = useApp();
  const navigate = useNavigate();
  const [progress, setProgress] = useState<Progress | null>(null);
  const [history, setHistory] = useState<DiagnosticResult[]>([]);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [org, setOrg] = useState<Organization | null>(null);
  const [courses, setCourses] = useState<CourseSummary[] | null>(null);

  useEffect(() => {
    api.courses().then((res) => setCourses(res.courses), () => undefined);
  }, [user]);

  useEffect(() => {
    if (!user) return;
    api.progress().then(setProgress, () => undefined);
    api.diagnostics().then(setHistory, () => undefined);
    api.usage().then(setUsage, () => undefined);
    api.org().then(setOrg, () => undefined);
  }, [user]);

  const courseStats = courses && {
    done: courses.reduce((n, c) => n + c.completed, 0),
    total: courses.reduce((n, c) => n + c.lessons_count, 0),
    started: courses.filter((c) => c.status !== "not_started").length,
  };
  const resume = courses?.find((c) => c.status === "in_progress" && c.next_lesson_id);

  const diag = profile?.diagnostic;
  const name = user?.display_name || profile?.name || "";
  const discipline = domainLabel(profile?.domain) || "votre discipline";
  const target = nextLevel(diag?.cefr);
  const favorites = progress
    ? Object.entries(progress.messages_by_agent)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([id, count]) => ({ agent: catalog.agents.find((a) => a.id === id), count }))
        .filter((f) => f.agent)
    : [];

  const scorePoints = [...history]
    .reverse()
    .slice(-8)
    .map((d, i) => ({
      label: d.created_at ? SHORT_DATE.format(new Date(d.created_at)) : `Test ${i + 1}`,
      date: d.created_at ? formatDate(d.created_at) : "",
      score: d.score,
      cefr: d.cefr,
    }));
  const skillPoints = diag
    ? Object.keys(SKILL_LABELS)
        .filter((id) => typeof diag.skill_scores?.[id] === "number")
        .map((id) => ({ id, label: SKILL_LABELS[id], score: Math.round(diag.skill_scores[id]), color: SKILL_COLORS[id] }))
    : [];

  function openTool(agent: string) {
    updateProfile({ preferredAgent: agent, journeyStep: "train" });
    navigate(`/formation?agent=${agent}`);
  }

  // Action principale unique : reprendre un cours, sinon le test, sinon la première étape du parcours.
  const primary = resume
    ? { label: `Reprendre « ${resume.title} »`, to: `/cours/${resume.id}/${resume.next_lesson_id}` }
    : !diag
      ? { label: "Évaluer mon niveau", to: profile?.domain ? "/diagnostic" : "/profil" }
      : diag.roadmap?.length
        ? { label: "Commencer mon parcours", agent: diag.roadmap[0].agent }
        : { label: "Explorer les cours", to: "/cours" };

  const metaLine = [audienceLabel(profile?.audience), org?.name].filter(Boolean).join(" · ");

  return (
    <AppShell>
      <BentoGrid className="dash">
        {/* ---------- Accueil ---------- */}
        <Tile span={8} tone="ink" className="dash-welcome">
          <p className="overline">
            {new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(new Date())}
            {progress?.last_activity && ` · dernière activité le ${formatDate(progress.last_activity)}`}
          </p>
          <h1 className="dash-title">
            {greeting()}
            {name ? `, ${name}` : " et bienvenue"}.
          </h1>
          <p className="dash-lead">
            Votre parcours d’anglais académique en <em>{discipline.toLowerCase()}</em>
            {metaLine && <span className="dash-meta"> — {metaLine}</span>}
          </p>
          <div className="dash-actions">
            {"to" in primary && primary.to ? (
              <Link to={primary.to} className="btn btn-gold">
                {primary.label} <Icon name="arrowRight" className="icon icon-sm" />
              </Link>
            ) : (
              <button type="button" className="btn btn-gold" onClick={() => openTool((primary as { agent: string }).agent)}>
                {primary.label} <Icon name="arrowRight" className="icon icon-sm" />
              </button>
            )}
            {user ? (
              <Link to="/profil" className="btn btn-on-ink">
                <Icon name="grad" className="icon icon-sm" /> Changer de spécialité
              </Link>
            ) : (
              <button type="button" className="btn btn-on-ink" onClick={() => openAccount("register")}>
                Créer mon compte gratuit
              </button>
            )}
          </div>
        </Tile>

        <Tile span={4} className="dash-level">
          <TileHeader overline="Mon niveau" title={diag ? "Niveau indicatif" : "Pas encore évalué"} />
          {diag ? (
            <>
              <div className="level-row">
                <CefrBadge level={diag.cefr} size="lg" />
                {target && (
                  <>
                    <Icon name="arrowRight" className="icon level-arrow" />
                    <span className="level-target">
                      <small>Objectif</small>
                      <strong>{target}</strong>
                    </span>
                  </>
                )}
              </div>
              <div className="level-score">
                <div className="level-score-head">
                  <span>Score du dernier test</span>
                  <strong className="tabular">{diag.score} / 100</strong>
                </div>
                <div className="bar" role="img" aria-label={`Score ${diag.score} sur 100`}>
                  <span style={{ width: `${diag.score}%` }} />
                </div>
              </div>
              <Link to="/test-de-niveau" className="link-more">
                Voir ma feuille de route <Icon name="arrowRight" className="icon icon-sm" />
              </Link>
            </>
          ) : (
            <EmptyState
              icon="clipboardCheck"
              title="Situez-vous en 15 minutes"
              action={
                <Link to={profile?.domain ? "/diagnostic" : "/profil"} className="btn btn-secondary btn-sm">
                  Passer le test
                </Link>
              }
            >
              Un test adaptatif mesure vos quatre compétences et propose un parcours.
            </EmptyState>
          )}
        </Tile>

        {/* ---------- Indicateurs ---------- */}
        <StatTile
          label="Leçons terminées"
          icon="bookText"
          value={courseStats ? courseStats.done : null}
          suffix={courseStats ? `/ ${courseStats.total}` : undefined}
          hint={courseStats ? `${courseStats.started} cours commencé(s)` : "Chargement des cours…"}
          to="/cours"
        />
        <StatTile
          label="Messages IA aujourd’hui"
          icon="sparkle"
          value={usage ? usage.used : null}
          suffix={usage ? `/ ${usage.limit}` : undefined}
          hint={usage ? `Plan ${usage.plan_label}` : user ? "Quota du jour" : "Connectez-vous pour suivre votre quota"}
        />
        <StatTile
          label="Jours actifs"
          icon="calendar"
          value={progress ? progress.active_days : null}
          hint={progress ? `${progress.conversations} conversation(s)` : "Votre régularité apparaîtra ici"}
        />
        <StatTile label="Certifications" icon="award" value={null} hint="Examens bientôt disponibles" to="/certifications" />

        {/* ---------- Graphiques ---------- */}
        <Tile span={8}>
          {scorePoints.length >= 2 ? (
            <ChartCard
              title="Évolution de mon score"
              caption="Tests de positionnement, du plus ancien au plus récent"
              summary={`Score passé de ${scorePoints[0].score} à ${scorePoints[scorePoints.length - 1].score} sur ${scorePoints.length} tests.`}
              table={{ columns: ["Date", "Niveau", "Score"], rows: scorePoints.map((p) => [p.date || p.label, p.cefr, p.score]) }}
            >
              <Suspense fallback={<ChartFallback />}>
                <ScoreTrendChart data={scorePoints} />
              </Suspense>
            </ChartCard>
          ) : (
            <>
              <TileHeader title="Évolution de mon score" />
              <EmptyState icon="trendingUp" title="Pas encore de courbe">
                Passez le test de positionnement au moins deux fois pour suivre votre progression.
              </EmptyState>
            </>
          )}
          <dl className="dash-mini">
            <div>
              <dt>Conversations</dt>
              <dd className="tabular">{progress?.conversations ?? "—"}</dd>
            </div>
            <div>
              <dt>Messages envoyés</dt>
              <dd className="tabular">{progress?.total_messages ?? "—"}</dd>
            </div>
            <div>
              <dt>Tests passés</dt>
              <dd className="tabular">{user ? (progress?.diagnostics_count ?? "—") : diag ? 1 : 0}</dd>
            </div>
            <div>
              <dt>Meilleur score</dt>
              <dd className="tabular">{progress?.best_score ?? diag?.score ?? "—"}</dd>
            </div>
          </dl>
        </Tile>

        <Tile span={4}>
          {skillPoints.length ? (
            <ChartCard
              title="Mes compétences"
              caption="Dernier test, sur 100"
              summary={skillPoints.map((s) => `${s.label} : ${s.score}`).join(" ; ")}
              table={{ columns: ["Compétence", "Score"], rows: skillPoints.map((s) => [s.label, s.score]) }}
            >
              <Suspense fallback={<ChartFallback />}>
                <SkillBarsChart data={skillPoints} />
              </Suspense>
            </ChartCard>
          ) : (
            <>
              <TileHeader title="Mes compétences" />
              <EmptyState icon="target" title="Profil de compétences">
                Cours magistral, vocabulaire, interaction et recherche : vos scores s’afficheront après le test.
              </EmptyState>
            </>
          )}
        </Tile>

        {/* ---------- Parcours et favoris ---------- */}
        <Tile span={8}>
          <TileHeader
            overline="Parcours"
            title="Mon parcours recommandé"
            action={
              <Link to="/test-de-niveau" className="link-more">
                Feuille de route <Icon name="arrowRight" className="icon icon-sm" />
              </Link>
            }
          />
          {diag?.roadmap?.length ? (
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
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => openTool(module.agent)}>
                    Commencer <span className="sr-only">: {module.title}</span>
                    <Icon name="arrowRight" className="icon icon-sm" />
                  </button>
                </li>
              ))}
            </ol>
          ) : (
            <EmptyState
              icon="layers"
              title="Votre parcours se construit après le test"
              action={
                <Link to={profile?.domain ? "/diagnostic" : "/profil"} className="btn btn-secondary btn-sm">
                  Commencer le test
                </Link>
              }
            >
              Nous vous proposerons des modules courts, adaptés à vos points faibles.
            </EmptyState>
          )}
        </Tile>

        <Tile span={4}>
          <TileHeader
            overline="Assistants IA"
            title="Mes outils favoris"
            action={
              <Link to="/outils-ia" className="link-more">
                Voir tout <Icon name="arrowRight" className="icon icon-sm" />
              </Link>
            }
          />
          {favorites.length ? (
            <ul className="fav-list">
              {favorites.map(({ agent, count }) => (
                <li key={agent!.id}>
                  <button type="button" onClick={() => openTool(agent!.id)}>
                    <span className="fav-icon" aria-hidden="true">
                      <Icon name={agentIcon(agent!.id)} />
                    </span>
                    <span className="fav-copy">
                      <strong>{agent!.name}</strong>
                      <small className="tabular">{count} message(s)</small>
                    </span>
                    <Icon name="chevronRight" className="icon icon-sm" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon="sparkle" title="Aucun favori pour l’instant">
              Vos agents les plus utilisés apparaîtront ici.
            </EmptyState>
          )}
        </Tile>

        {/* ---------- Outils, échéances, université ---------- */}
        <Tile span={6}>
          <TileHeader
            overline="Assistants IA"
            title="Boostez votre enseignement"
            action={
              <Link to="/outils-ia" className="link-more">
                Tous les outils <Icon name="arrowRight" className="icon icon-sm" />
              </Link>
            }
          />
          <div className="tool-grid">
            {TOOLS.map((tool) => (
              <button key={tool.agent} type="button" className="tool-card" onClick={() => openTool(tool.agent)}>
                <span className="tool-icon" aria-hidden="true">
                  <Icon name={tool.icon} />
                </span>
                <span className="tool-copy">
                  <strong>{tool.title}</strong>
                  <small>{tool.text}</small>
                </span>
                <span className="tool-points">{tool.points.join(" · ")}</span>
                <span className="tool-cta">
                  {tool.cta} <Icon name="arrowRight" className="icon icon-xs" />
                </span>
              </button>
            ))}
          </div>
        </Tile>

        <Tile span={3}>
          <TileHeader
            overline="Agenda"
            title="Prochaines échéances"
            action={
              <Link to="/calendrier" className="link-more">
                Voir <Icon name="arrowRight" className="icon icon-sm" />
              </Link>
            }
          />
          <EmptyState icon="calendar" title="Rien de prévu">
            Le calendrier de vos cours et examens arrive bientôt.
          </EmptyState>
        </Tile>

        <Tile span={3} className="dash-uni">
          <TileHeader overline="Établissement" title="Votre université" />
          {org ? (
            <>
              <div className="uni-row">
                <span className="tile-icon" aria-hidden="true">
                  <Icon name="building" />
                </span>
                <div>
                  <strong>{org.name}</strong>
                  <small className="tabular">
                    Plan {org.plan_label} · {org.members} / {org.seats} membres
                  </small>
                </div>
              </div>
              <Link to="/mon-universite" className="btn btn-secondary btn-sm">
                Voir l’espace
              </Link>
            </>
          ) : (
            <>
              <p className="muted">Créez l’espace de votre établissement ou rejoignez-le avec un lien d’invitation.</p>
              <Link to="/mon-universite" className="btn btn-secondary btn-sm">
                {user ? "Créer ou rejoindre" : "Découvrir"}
              </Link>
            </>
          )}
        </Tile>
      </BentoGrid>
    </AppShell>
  );
}
