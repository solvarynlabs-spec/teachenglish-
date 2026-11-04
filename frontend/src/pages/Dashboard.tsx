import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { formatDate } from "../components/AccountDialog";
import { AppShell } from "../components/AppShell";
import { Icon, type IconName } from "../components/Icon";
import { AGENT_ICONS } from "../data/agents";
import { api } from "../lib/api";
import { MODULE_LABEL, SKILLS, SKILL_META, cefrForBand, formatBand, skillFromAgent, useIeltsLevel } from "../lib/ielts";
import { initials } from "../lib/profile";
import { useApp } from "../state/AppContext";
import type { CalendarEvent, Organization, Progress, Usage } from "../types";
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
          <stop offset="0" stopColor="#1d5bff" />
          <stop offset="1" stopColor="#19b8e0" />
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

export function DashboardPage() {
  const { user, profile, catalog, audienceLabel, openAccount, updateProfile } = useApp();
  const navigate = useNavigate();
  const level = useIeltsLevel();
  const [progress, setProgress] = useState<Progress | null>(null);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [org, setOrg] = useState<Organization | null>(null);
  const [events, setEvents] = useState<CalendarEvent[]>([]);

  useEffect(() => {
    if (!user) return;
    api.progress().then(setProgress, () => undefined);
    api.usage().then(setUsage, () => undefined);
    api.org().then(setOrg, () => undefined);
    api.upcomingEvents(3).then(setEvents, () => undefined);
  }, [user]);

  const name = user?.display_name || profile?.name || "";
  const firstName = name ? name : "et bienvenue";
  const measured = level.overall != null;
  const weakest = level.bands ? [...SKILLS].sort((a, b) => level.bands![a] - level.bands![b])[0] : null;
  const favorites = progress
    ? Object.entries(progress.messages_by_agent)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([id, count]) => ({ agent: catalog.agents.find((a) => a.id === id), count }))
        .filter((f) => f.agent)
    : [];

  function openTool(agent: string) {
    const skill = skillFromAgent(agent);
    if (skill) {
      navigate(`/ielts/${skill}`);
      return;
    }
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
                <span>IELTS</span> : votre préparation
                <br />
                avec <span className="cyan">5 agents IA</span> à votre niveau.
              </h1>
              <p className="dash-lead">
                Un agent mesure votre band, quatre agents vous entraînent en Listening, Reading, Writing et Speaking.
              </p>
              <div className="cta-row">
                <Link to={measured ? `/ielts/${weakest}` : "/ielts/test"} className="btn btn-primary btn-sm">
                  <Icon name={measured ? "rocket" : "target"} className="icon icon-sm" />{" "}
                  {measured ? "Continuer l’entraînement" : "Passer le test de niveau"}
                </Link>
                <Link to="/ielts" className="btn btn-sm dash-outline">
                  {MODULE_LABEL[level.module]}
                </Link>
              </div>
            </div>
            <div className="dash-hero-art" aria-hidden="true">
              <img className="dash-photo" src="/static/img/campus/amphi-medea.jpg" alt="" decoding="async" />
              <p className="dash-quote">
                “Listen, read,
                <br />
                write and speak
                <br />
                your way to
                <br />
                your target band.”
              </p>
            </div>
          </section>

          <section className="stat-grid" aria-label="Résumé">
            <StatCard icon="chart" title="Overall band" to="/ielts/test">
              <p className="stat-big">
                {formatBand(level.overall)}
                {measured && <span className="badge badge-success">CECRL {cefrForBand(level.overall!)}</span>}
              </p>
              <div className="meter meter-success">
                <span style={{ width: `${((level.overall ?? 0) / 9) * 100}%` }} />
              </div>
              <small className="stat-foot">{measured ? "Estimé par l’agent de positionnement" : "Passez le test de niveau"}</small>
            </StatCard>
            <StatCard icon="target" title="Band visé" tone="purple" to="/ielts">
              <p className="stat-big">{formatBand(level.target)}</p>
              <div className="meter">
                <span style={{ width: `${((level.target ?? 0) / 9) * 100}%` }} />
              </div>
              <small className="stat-foot">
                {level.target != null && measured
                  ? level.target > level.overall!
                    ? <>Encore +{(level.target - level.overall!).toFixed(1)}</>
                    : "Objectif atteint 🎉"
                  : "Fixez votre objectif"}
              </small>
            </StatCard>
            <StatCard icon="clock" title="Quota du jour" tone="green">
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
            <StatCard icon="award" title="Tests passés" tone="orange" to="/ielts">
              <p className="stat-big">{user ? level.history.length : measured ? 1 : 0}</p>
              <small className="stat-foot">Tests de niveau IELTS</small>
            </StatCard>
          </section>

          <section className="panel-card">
            <div className="panel-card-head">
              <div>
                <h2>Mes 4 agents IELTS</h2>
                <p className="muted">Chaque agent s’adapte à votre band dans sa compétence.</p>
              </div>
              <Link to="/ielts" className="link-more">
                Mon espace IELTS <Icon name="arrowRight" className="icon icon-sm" />
              </Link>
            </div>
            <div className="tool-grid">
              {SKILLS.map((skill) => {
                const meta = SKILL_META[skill];
                return (
                  <article key={skill} className="tool-card has-photo">
                    <span className="tool-photo">
                      <img src={meta.photo} alt="" loading="lazy" decoding="async" />
                    </span>
                    <div className="tool-card-head">
                      <span className="tool-icon">
                        <Icon name={meta.icon} />
                      </span>
                      <div>
                        <strong>{meta.agentName}</strong>
                        <small>Band {formatBand(level.bands?.[skill])}</small>
                      </div>
                    </div>
                    <p className="muted small">{meta.pitch}</p>
                    <Link to={`/ielts/${skill}`} className="btn btn-primary btn-sm btn-block">
                      S’entraîner <Icon name="arrowRight" className="icon icon-sm" />
                    </Link>
                  </article>
                );
              })}
            </div>
          </section>

          <section className="panel-card">
            <div className="panel-card-head">
              <h2>Ma progression</h2>
              <Link to="/ielts/test" className="link-more">
                {measured ? "Repasser le test" : "Passer le test"} <Icon name="arrowRight" className="icon icon-sm" />
              </Link>
            </div>
            {level.bands ? (
              <div className="band-bars">
                {SKILLS.map((skill) => (
                  <div key={skill} className={`band-bar-row skill-${skill}`}>
                    <span>
                      <Icon name={SKILL_META[skill].icon} className="icon icon-sm" /> {SKILL_META[skill].label}
                    </span>
                    <span className="band-bar" aria-hidden="true">
                      <i style={{ width: `${(level.bands![skill] / 9) * 100}%` }} />
                      {level.target != null && <b style={{ left: `${(level.target / 9) * 100}%` }} title="Objectif" />}
                    </span>
                    <strong>{formatBand(level.bands![skill])}</strong>
                  </div>
                ))}
                {level.history.length > 1 && (
                  <p className="muted small">
                    Historique : {level.history.map((h) => formatBand(h.overall)).join(" → ")}
                  </p>
                )}
              </div>
            ) : (
              <div className="empty-note">
                L’agent de positionnement mesure vos 4 compétences en 20 minutes.{" "}
                <Link to="/ielts/test">Commencer le test</Link>
              </div>
            )}
          </section>
        </div>

        <aside className="dash-side">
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
            {level.overall != null && (
              <>
                <div className="profile-level">
                  <span>
                    Band {formatBand(level.overall)} {level.target != null && `→ ${formatBand(level.target)}`}
                  </span>
                  <strong>{MODULE_LABEL[level.module].replace("IELTS ", "")}</strong>
                </div>
                <div className="meter meter-success">
                  <span style={{ width: `${(level.overall / 9) * 100}%` }} />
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
                      <span className="fav-icon">{AGENT_ICONS[agent!.id] ?? "✦"}</span>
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
