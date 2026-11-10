import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { formatDate } from "../components/AccountDialog";
import { AppShell } from "../components/AppShell";
import { LearningPathView } from "../components/LearningPath";
import { MyPrograms } from "../components/Coordination";
import { Achievements, ActivityHistory, RecentExercises, SkillIndicators } from "../components/DashboardSections";
import { AgentIcon, Icon, type IconName } from "../components/Icon";
import { themeOf } from "../data/agentThemes";
import { PromoBanner } from "../components/Promo";
import { api } from "../lib/api";
import { initials } from "../lib/profile";
import { useApp } from "../state/AppContext";
import type { CalendarEvent, DashboardData, CourseSummary, DiagnosticResult, Organization, Progress, Usage } from "../types";
import { KIND_LABEL } from "./Calendar";
import { locale } from "../i18n";

const LEVELS = ["A2", "B1", "B2", "C1", "C2"];

export function nextLevel(cefr?: string) {
  const i = cefr ? LEVELS.indexOf(cefr) : -1;
  return i >= 0 && i < LEVELS.length - 1 ? LEVELS[i + 1] : undefined;
}

/** Anneau de progression (SVG). */
export function Ring({ value, label, size = 112 }: { value: number; label?: string; size?: number }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value));
  return (
    <svg className="ring" width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={label ?? `${pct} %`}>
      <defs>
        <linearGradient id="ring-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1f5fbf" />
          <stop offset="1" stopColor="#9fb8e6" />
        </linearGradient>
      </defs>
      <circle cx="50" cy="50" r={r} fill="none" stroke="var(--bg-2)" strokeWidth="9" />
      <circle
        cx="50"
        cy="50"
        r={r}
        fill="none"
        stroke="url(#ring-grad)"
        strokeWidth="9"
        strokeLinecap="round"
        strokeDasharray={`${(pct / 100) * c} ${c}`}
        transform="rotate(-90 50 50)"
      />
      <text x="50" y="56" textAnchor="middle" className="ring-text">
        {pct}%
      </text>
    </svg>
  );
}

/** Courbe de l'évolution des scores aux tests de positionnement. */
function ScoreChart({ history }: { history: DiagnosticResult[] }) {
  if (history.length < 2) {
    return <p className="empty-note">Passez le test plusieurs fois pour voir l’évolution de votre niveau.</p>;
  }
  const points = [...history].reverse().slice(-8);
  const w = 280;
  const h = 90;
  const x = (i: number) => 14 + (i * (w - 28)) / (points.length - 1);
  const y = (score: number) => h - 14 - (score / 100) * (h - 28);
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.score)}`).join(" ");
  return (
    <svg className="score-chart" viewBox={`0 0 ${w} ${h + 18}`} role="img" aria-label="Évolution des scores">
      <path d={path} fill="none" stroke="var(--primary)" strokeWidth="2.5" strokeLinejoin="round" />
      {points.map((p, i) => (
        <g key={i}>
          <circle cx={x(i)} cy={y(p.score)} r="3.5" fill="#fff" stroke="var(--primary)" strokeWidth="2" />
          <text x={x(i)} y={h + 12} textAnchor="middle" className="chart-label">
            {p.cefr}
          </text>
        </g>
      ))}
    </svg>
  );
}

function StatCard({
  icon,
  title,
  children,
  to,
  tone = "blue",
}: {
  icon: IconName;
  title: string;
  children: ReactNode;
  to?: string;
  tone?: string;
}) {
  const body = (
    <>
      <div className="stat-head">
        <span className={`stat-icon tone-${tone}`}>
          <Icon name={icon} />
        </span>
        <span>{title}</span>
      </div>
      {children}
    </>
  );
  return to ? (
    <Link to={to} className="stat-card panel-card">
      {body}
    </Link>
  ) : (
    <div className="stat-card panel-card">{body}</div>
  );
}

const TOOLS: { agent: string; title: string; text: string; points: string[]; cta: string }[] = [
  { agent: "recherche", title: "Recherche & publication", text: "Thèse, abstract, conférence", points: ["Structurer un abstract", "Répondre aux relecteurs", "Préparer la soutenance"], cta: "Accéder" },
  { agent: "enseignant", title: "Séance amphi", text: "Concevoir un cours en anglais", points: ["Plan de 20–30 min", "Formules de transition", "Mini-évaluation"], cta: "Utiliser" },
  { agent: "speaking", title: "Speaking 3D", text: "Coach oral avec dictée", points: ["Ouvrir un cours", "Questions d’étudiants", "Voix du coach"], cta: "Utiliser" },
  { agent: "quiz", title: "Quiz", text: "Exercices corrigés", points: ["Vocabulaire de discipline", "Signposting", "Feedback immédiat"], cta: "Créer" },
];

export function DashboardPage() {
  const { user, profile, catalog, domainLabel, audienceLabel, openAccount, updateProfile } = useApp();
  const navigate = useNavigate();
  const [progress, setProgress] = useState<Progress | null>(null);
  const [history, setHistory] = useState<DiagnosticResult[]>([]);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [org, setOrg] = useState<Organization | null>(null);
  const [courses, setCourses] = useState<CourseSummary[] | null>(null);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [board, setBoard] = useState<DashboardData | null>(null);

  useEffect(() => {
    api.courses().then((res) => setCourses(res.courses), () => undefined);
  }, [user]);

  const courseStats = courses && {
    done: courses.reduce((n, c) => n + c.completed, 0),
    total: courses.reduce((n, c) => n + c.lessons_count, 0),
    started: courses.filter((c) => c.status !== "not_started").length,
  };

  useEffect(() => {
    if (!user) return;
    api.progress().then(setProgress, () => undefined);
    api.dashboard().then(setBoard, () => undefined);
    api.diagnostics().then(setHistory, () => undefined);
    api.usage().then(setUsage, () => undefined);
    api.org().then(setOrg, () => undefined);
    api.upcomingEvents(3).then(setEvents, () => undefined);
  }, [user]);

  const diag = profile?.diagnostic;
  const name = user?.display_name || profile?.name || "";
  const firstName = name ? name : "et bienvenue";
  const discipline = domainLabel(profile?.domain) || "Votre discipline";
  const target = nextLevel(diag?.cefr);
  const favorites = progress
    ? Object.entries(progress.messages_by_agent)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([id, count]) => ({ agent: catalog.agents.find((a) => a.id === id), count }))
        .filter((f) => f.agent)
    : [];

  function openTool(agent: string) {
    updateProfile({ preferredAgent: agent, journeyStep: "train" });
    navigate(`/formation?agent=${agent}`);
  }

  return (
    <AppShell>
      <div className="dash-grid">
        <div className="dash-main">
          <section className="dash-hero">
            <div className="dash-hero-copy">
              <p className="dash-hello">Bonjour {firstName} 👋</p>
              <p className="dash-sub">Ravi de vous revoir sur TeachInEnglish.</p>
              <h1>
                Votre parcours en <span>anglais académique</span>
                <br />
                continue ici.
              </h1>
              <p className="dash-lead">Apprenez, progressez, publiez… et ouvrez-vous sur le monde.</p>
              <div className="cta-row">
                <span className="btn btn-primary btn-sm dash-tag">
                  <Icon name="grad" className="icon icon-sm" /> {discipline}
                </span>
                <Link to="/profil" className="btn btn-sm dash-outline">
                  Changer de spécialité
                </Link>
              </div>
            </div>
            <div className="dash-hero-art" aria-hidden="true">
              <img className="dash-photo" src="/static/img/campus/amphi-medea.jpg" alt="" decoding="async" />
              <p className="dash-quote">
                “Better English,
                <br />
                more opportunities,
                <br />
                for a stronger
                <br />
                Algerian academia.”
              </p>
            </div>
          </section>

          <section className="stat-grid" aria-label="Résumé">
            <StatCard icon="gauge" title="Mon niveau" to="/test-de-niveau">
              {diag ? (
                <>
                  <p className="stat-big">
                    {diag.cefr} {target && <><Icon name="arrowRight" className="icon icon-sm" /> {target}</>}
                    <span className="badge badge-success">Indicatif</span>
                  </p>
                  <div className="meter meter-success">
                    <span style={{ width: `${diag.score}%` }} />
                  </div>
                  <small className="stat-foot">Score {diag.score} %</small>
                </>
              ) : (
                <>
                  <p className="stat-big">—</p>
                  <small className="stat-foot">Passez le test de positionnement</small>
                </>
              )}
            </StatCard>
            <StatCard icon="bookOpen" title="Leçons terminées" tone="purple" to="/cours">
              {board ? (
                <>
                  <p className="stat-big">
                    {board.lessons.completed} <small>/ {board.lessons.total} leçons</small>
                  </p>
                  <div className="meter">
                    <span style={{ width: `${(board.lessons.completed / Math.max(1, board.lessons.total)) * 100}%` }} />
                  </div>
                  <small className="stat-foot">{board.lessons.in_progress} leçon(s) en cours</small>
                </>
              ) : courseStats ? (
                <>
                  <p className="stat-big">
                    {courseStats.done} <small>/ {courseStats.total} leçons</small>
                  </p>
                  <div className="meter">
                    <span style={{ width: `${courseStats.total ? (courseStats.done / courseStats.total) * 100 : 0}%` }} />
                  </div>
                  <small className="stat-foot">{courseStats.started} cours commencé(s)</small>
                </>
              ) : (
                <p className="stat-big">—</p>
              )}
            </StatCard>
            <StatCard icon="bolt" title="Quota du jour" tone="green">
              {usage ? (
                <>
                  <p className="stat-big">
                    {usage.used} <small>/ {usage.limit}</small>
                  </p>
                  <div className="meter">
                    <span style={{ width: `${Math.min(100, (usage.used / Math.max(1, usage.limit)) * 100)}%` }} />
                  </div>
                  <small className="stat-foot">Plan {usage.plan_label}</small>
                </>
              ) : (
                <>
                  <p className="stat-big">—</p>
                  <small className="stat-foot">Messages avec les agents IA</small>
                </>
              )}
            </StatCard>
            <StatCard icon="flame" title="Régularité" tone="orange">
              {board ? (
                <>
                  <p className="stat-big">
                    {board.activity.streak} <small>jour(s) de suite</small>
                  </p>
                  <div className="meter">
                    <span style={{ width: `${(board.activity.active_days / 28) * 100}%` }} />
                  </div>
                  <small className="stat-foot">{board.activity.active_days} jour(s) actif(s) sur 28</small>
                </>
              ) : (
                <>
                  <p className="stat-big">—</p>
                  <small className="stat-foot">Connectez-vous pour suivre votre activité</small>
                </>
              )}
            </StatCard>
          </section>

          <PromoBanner hasLevel={Boolean(diag)} signedIn={Boolean(user)} />

          <section className="panel-card">
            <div className="panel-card-head">
              <h2>Mon parcours recommandé</h2>
              <Link to="/feuille-de-route" className="link-more">
                Tout le parcours <Icon name="arrowRight" className="icon icon-sm" />
              </Link>
            </div>
            <LearningPathView compact />
          </section>

          <section className="panel-card">
            <div className="panel-card-head">
              <div>
                <h2>Outils IA</h2>
                <p className="muted">Boostez votre enseignement avec des agents spécialisés.</p>
              </div>
              <Link to="/outils-ia" className="link-more">
                Tous les outils <Icon name="arrowRight" className="icon icon-sm" />
              </Link>
            </div>
            <div className="tool-grid">
              {TOOLS.map((tool) => (
                <article
                  key={tool.agent}
                  className="tool-card has-photo"
                  style={{ "--agent": themeOf(tool.agent).accent } as CSSProperties}
                >
                  <span className="tool-photo">
                    <img src={themeOf(tool.agent).photo} alt="" loading="lazy" decoding="async" />
                  </span>
                  <div className="tool-card-head">
                    <span className="tool-icon">
                      <AgentIcon id={tool.agent} />
                    </span>
                    <div>
                      <strong>{tool.title}</strong>
                      <small>{tool.text}</small>
                    </div>
                  </div>
                  <ul>
                    {tool.points.map((p) => (
                      <li key={p}>
                        <Icon name="check" className="icon icon-sm" /> {p}
                      </li>
                    ))}
                  </ul>
                  <button type="button" className="btn btn-primary btn-sm btn-block" onClick={() => openTool(tool.agent)}>
                    {tool.cta} <Icon name="arrowRight" className="icon icon-sm" />
                  </button>
                </article>
              ))}
            </div>
          </section>

          <section className="panel-card">
            <div className="panel-card-head">
              <h2>Ma progression</h2>
            </div>
            <div className="progress-row">
              <div className="progress-ring-block">
                <Ring value={diag?.score ?? 0} label="Score du dernier test" />
                <div>
                  <span className="muted">Niveau actuel</span>
                  <p className="stat-big">
                    {diag?.cefr ?? "—"} {target && <><Icon name="arrowRight" className="icon icon-sm" /> {target}</>}
                  </p>
                </div>
              </div>
              <div className="progress-chart">
                <span className="muted">Évolution de mon niveau</span>
                <ScoreChart history={history} />
              </div>
              <div className="progress-mini">
                {[
                  { icon: "chat" as IconName, label: "Conversations", value: progress?.conversations ?? "—" },
                  { icon: "calendar" as IconName, label: "Jours actifs", value: progress?.active_days ?? "—" },
                  { icon: "target" as IconName, label: "Tests passés", value: user ? progress?.diagnostics_count ?? "—" : diag ? 1 : 0 },
                ].map((s) => (
                  <div key={s.label} className="mini-stat">
                    <Icon name={s.icon} className="icon icon-sm" />
                    <span>{s.label}</span>
                    <strong>{s.value}</strong>
                  </div>
                ))}
              </div>
            </div>
            {board && (
              <div className="dash-skills">
                <h3>Indicateurs par compétence</h3>
                <SkillIndicators data={board} />
              </div>
            )}
          </section>

          {user && <MyPrograms />}
          {board && (
            <>
              <section className="panel-card">
                <div className="panel-card-head">
                  <h2>Exercices et leçons</h2>
                  <Link to="/cours" className="link-more">
                    Mes cours <Icon name="arrowRight" className="icon icon-sm" />
                  </Link>
                </div>
                <RecentExercises data={board} />
              </section>
              <section className="panel-card">
                <div className="panel-card-head">
                  <h2>Historique d’activité</h2>
                </div>
                <ActivityHistory data={board} />
              </section>
            </>
          )}
        </div>

        <aside className="dash-side">
          {board && <Achievements data={board} />}
          <section className="panel-card profile-card">
            <div className="profile-card-head">
              <span className="avatar-initials avatar-lg" aria-hidden="true">
                {initials(name)}
              </span>
              <div>
                <strong>{name || "Invité"}</strong>
                <p className="muted">{audienceLabel(profile?.audience) || "Profil à compléter"}</p>
                {org && <p className="muted">{org.name}</p>}
              </div>
            </div>
            {diag && (
              <>
                <div className="profile-level">
                  <span>
                    Niveau {diag.cefr} {target && `→ ${target}`}
                  </span>
                  <strong>{diag.score} %</strong>
                </div>
                <div className="meter meter-success">
                  <span style={{ width: `${diag.score}%` }} />
                </div>
              </>
            )}
            {user ? (
              <Link to="/parametres" className="btn btn-primary btn-block">
                Voir mon profil
              </Link>
            ) : (
              <button type="button" className="btn btn-primary btn-block" onClick={() => openAccount("register")}>
                Créer mon compte gratuit
              </button>
            )}
          </section>

          <section className="panel-card">
            <div className="panel-card-head">
              <h2>Mes outils favoris</h2>
              <Link to="/outils-ia" className="link-more">
                Voir tout <Icon name="arrowRight" className="icon icon-sm" />
              </Link>
            </div>
            {favorites.length ? (
              <ul className="fav-list">
                {favorites.map(({ agent, count }) => (
                  <li key={agent!.id}>
                    <button type="button" onClick={() => openTool(agent!.id)}>
                      <span className="fav-icon" style={{ "--agent": themeOf(agent!.id).accent } as CSSProperties}>
                        <AgentIcon id={agent!.id} className="icon icon-sm" />
                      </span>
                      <span>
                        <strong>{agent!.name}</strong>
                        <small>{count} message(s)</small>
                      </span>
                      <Icon name="chevronRight" className="icon icon-sm" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="empty-note">Vos agents les plus utilisés apparaîtront ici.</p>
            )}
          </section>

          <section className="panel-card">
            <div className="panel-card-head">
              <h2>Prochaines échéances</h2>
              <Link to="/calendrier" className="link-more">
                Voir tout <Icon name="arrowRight" className="icon icon-sm" />
              </Link>
            </div>
            {events.length ? (
              <ul className="cal-upcoming">
                {events.map((e) => {
                  const date = new Date(e.starts_at);
                  return (
                    <li key={e.id}>
                      <Link to="/calendrier" className="dash-event">
                        <span className={`cal-date kind-${e.kind}`}>
                          <strong>{date.getDate()}</strong>
                          <small>{date.toLocaleDateString(locale(), { month: "short" })}</small>
                        </span>
                        <span className="cal-upcoming-copy">
                          <strong>{e.title}</strong>
                          <small>
                            {KIND_LABEL[e.kind]} · {date.toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" })}
                          </small>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="empty-note">
                {user ? "Aucune échéance à venir. Ajoutez vos séances et examens dans le calendrier." : "Connectez-vous pour retrouver vos échéances."}
              </p>
            )}
          </section>

          <section className="panel-card uni-card">
            <h2>Votre université</h2>
            {org ? (
              <>
                <div className="uni-row">
                  <Icon name="building" />
                  <div>
                    <strong>{org.name}</strong>
                    <small>
                      Plan {org.plan_label} · {org.members} / {org.seats} membres
                    </small>
                  </div>
                </div>
                <Link to="/mon-universite" className="btn btn-primary btn-sm">
                  Voir l’espace
                </Link>
              </>
            ) : (
              <>
                <p className="muted">Créez l’espace de votre établissement ou rejoignez-le avec un lien d’invitation.</p>
                <Link to="/mon-universite" className="btn btn-primary btn-sm">
                  {user ? "Créer ou rejoindre" : "Découvrir"}
                </Link>
              </>
            )}
            {progress?.last_activity && <small className="muted">Dernière activité : {formatDate(progress.last_activity)}</small>}
          </section>
        </aside>
      </div>
    </AppShell>
  );
}
