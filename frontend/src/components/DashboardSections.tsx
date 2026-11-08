import { Link } from "react-router-dom";
import { SKILL_LABELS } from "../data/skills";
import { locale } from "../i18n";
import type { DashboardData } from "../types";
import { Icon, type IconName } from "./Icon";

const EVENT_ICON: Record<string, IconName> = { lesson: "book", test: "target", correction: "pen" };
const ACHIEVEMENT_ICON: Record<string, IconName> = {
  first_test: "target",
  first_lesson: "book",
  five_lessons: "layers",
  module_done: "grad",
  perfect: "award",
  first_correction: "pen",
  streak_3: "rocket",
};

function shortDate(value: string) {
  return new Date(value).toLocaleDateString(locale(), { day: "numeric", month: "short" });
}

/** Skill-level indicators from the latest diagnostic, with the measured change since the previous one. */
export function SkillIndicators({ data }: { data: DashboardData }) {
  if (!data.skills.length) {
    return (
      <p className="empty-note">
        Passez le <Link to="/diagnostic">test de positionnement</Link> pour afficher vos indicateurs par compétence.
      </p>
    );
  }
  return (
    <ul className="skill-indicators">
      {data.skills.map((s) => (
        <li key={s.skill}>
          <span className="skill-indicator-label">{SKILL_LABELS[s.skill] ?? s.skill}</span>
          <span className={`meter skill-meter skill-${s.skill}`} aria-hidden="true">
            <span style={{ width: `${s.score}%` }} />
          </span>
          <span className="skill-indicator-value">
            {s.level && <span className="badge">{s.level}</span>} {s.score} %
            {s.change != null && s.change !== 0 && (
              <span className={`skill-change ${s.change > 0 ? "up" : "down"}`} title="Évolution depuis le test précédent">
                {s.change > 0 ? "+" : ""}
                {s.change}
              </span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Recent exercises and lessons in progress. */
export function RecentExercises({ data }: { data: DashboardData }) {
  return (
    <div className="recent-grid">
      <div>
        <h3>Exercices récents</h3>
        {data.recent_exercises.length ? (
          <ul className="recent-list">
            {data.recent_exercises.map((r, i) => (
              <li key={`${r.lesson_id}-${i}`}>
                <span className={`recent-score ${r.passed ? "ok" : "ko"}`}>{r.score} %</span>
                <span>
                  <Link to={`/cours/${r.course_id}/${r.lesson_id}`}>{r.title}</Link>
                  <small className="muted">
                    {r.course} · {shortDate(r.created_at)}
                  </small>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty-note">Vos exercices corrigés apparaîtront ici.</p>
        )}
      </div>
      <div>
        <h3>Leçons en cours</h3>
        {data.lessons.pending.length ? (
          <ul className="recent-list">
            {data.lessons.pending.map((l) => (
              <li key={`${l.course_id}-${l.lesson_id}`}>
                <Icon name="book" className="icon icon-sm" />
                <span>
                  <Link to={`/cours/${l.course_id}/${l.lesson_id}`}>{l.title}</Link>
                  <small className="muted">
                    {l.course}
                    {l.best_score != null && <> · meilleur score {l.best_score} %</>}
                  </small>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty-note">Aucune leçon commencée et non terminée.</p>
        )}
        {data.recommendations.length > 0 && (
          <>
            <h3>Entraînement conseillé</h3>
            <ul className="recent-list">
              {data.recommendations.map((r) => {
                const query = new URLSearchParams({ agent: r.agent, ...(r.prompt ? { prompt: r.prompt } : {}) });
                return (
                  <li key={`${r.kind}-${r.lesson_id ?? r.skill}`}>
                    <Icon name="target" className="icon icon-sm" />
                    <span>
                      <Link to={`/formation?${query}`}>{r.title}</Link>
                      <small className="muted">{r.reason}</small>
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

/** Activity over the last 28 days and the latest events. */
export function ActivityHistory({ data }: { data: DashboardData }) {
  const max = Math.max(1, ...data.activity.days.map((d) => d.total));
  return (
    <div className="activity">
      <div className="activity-chart" role="img" aria-label={`Activité des 28 derniers jours : ${data.activity.active_days} jour(s) actif(s)`}>
        {data.activity.days.map((d) => (
          <span
            key={d.date}
            className={`activity-bar${d.total ? "" : " is-empty"}`}
            style={{ height: `${d.total ? 12 + (d.total / max) * 88 : 6}%` }}
            title={`${shortDate(d.date)} : ${d.lessons} exercice(s), ${d.messages} message(s), ${d.corrections} correction(s), ${d.tests} test(s)`}
          />
        ))}
      </div>
      <p className="muted small">
        {data.activity.active_days} jour(s) actif(s) sur les 28 derniers · série en cours : {data.activity.streak} jour(s)
      </p>
      {data.activity.events.length > 0 ? (
        <ol className="timeline">
          {data.activity.events.map((e, i) => (
            <li key={`${e.kind}-${i}`}>
              <Icon name={EVENT_ICON[e.kind] ?? "check"} className="icon icon-sm" />
              <span>
                <strong>{e.title}</strong>
                <small className="muted">
                  {e.detail} · {new Date(e.at).toLocaleString(locale(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                </small>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="empty-note">Votre historique d’apprentissage apparaîtra ici.</p>
      )}
    </div>
  );
}

/** Achievement badges (can be hidden in the settings). */
export function Achievements({ data }: { data: DashboardData }) {
  if (!data.achievements) return null;
  const earned = data.achievements.filter((a) => a.earned).length;
  return (
    <section className="panel-card">
      <div className="panel-card-head">
        <h2>Badges</h2>
        <span className="muted small">
          {earned} / {data.achievements.length}
        </span>
      </div>
      <ul className="badge-grid">
        {data.achievements.map((a) => (
          <li key={a.id} className={a.earned ? "is-earned" : ""} title={a.description}>
            <span className="badge-icon">
              <Icon name={ACHIEVEMENT_ICON[a.id] ?? "award"} />
            </span>
            <span>{a.label}</span>
          </li>
        ))}
      </ul>
      <Link to="/parametres" className="muted small">
        Masquer les badges dans les paramètres
      </Link>
    </section>
  );
}
