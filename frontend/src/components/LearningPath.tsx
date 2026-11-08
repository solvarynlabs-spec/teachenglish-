import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { useApp } from "../state/AppContext";
import type { LearningPath, PathModule } from "../types";
import { Icon } from "./Icon";

const STATUS_LABEL: Record<string, string> = {
  completed: "Terminée",
  in_progress: "En cours",
  available: "Disponible",
  locked: "Verrouillée",
};

/** Learning path of the learner (SRS §4.5): from the account, or from the guest profile kept in the browser. */
export function useLearningPath() {
  const { user, profile, ready } = useApp();
  const [path, setPath] = useState<LearningPath | null>(null);
  const [error, setError] = useState("");
  const guestKey = user
    ? ""
    : [profile?.audience, profile?.domain, (profile?.objectives ?? []).join(","), (profile?.diagnostic?.weaknesses ?? []).join(",")].join("|");

  useEffect(() => {
    if (!ready) return;
    const params = user
      ? {}
      : {
          audience: profile?.audience,
          domain: profile?.domain,
          objectives: profile?.objectives?.join(","),
          weaknesses: profile?.diagnostic?.weaknesses?.join(","),
        };
    let alive = true;
    api.learningPath(params).then(
      (p) => alive && setPath(p),
      (e) => alive && setError(e instanceof Error ? e.message : "Parcours indisponible.")
    );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, user?.id, guestKey, profile?.updatedAt, profile?.diagnostic?.created_at]);

  return { path, error };
}

function ModuleCard({ module, index, expanded }: { module: PathModule; index: number; expanded: boolean }) {
  const [open, setOpen] = useState(expanded);
  const progress = module.total ? Math.round((module.completed / module.total) * 100) : 0;
  return (
    <li className={`path-module${module.done ? " is-done" : ""}`}>
      <div className="path-module-head">
        <span className={`path-step cat-${module.category}`} aria-hidden="true">
          {module.done ? <Icon name="check" /> : index + 1}
        </span>
        <div className="path-module-title">
          <span className={`badge path-cat cat-${module.category}`}>
            Module {module.category} · {module.category_label}
          </span>
          <Link to={`/cours/${module.course_id}`}>
            <strong>{module.title}</strong>
          </Link>
          <span className="muted small">
            {module.completed}/{module.total} leçons · {module.done ? "terminé" : <>{module.minutes_left} min restantes</>}
          </span>
        </div>
        {module.next_lesson ? (
          <Link to={`/cours/${module.course_id}/${module.next_lesson.id}`} className="btn btn-primary btn-sm">
            {module.lessons.some((l) => l.status === "completed" || l.status === "in_progress") ? "Continuer" : "Commencer"}{" "}
            <Icon name="arrowRight" className="icon icon-sm" />
          </Link>
        ) : (
          <Link to={`/cours/${module.course_id}`} className="btn btn-ghost btn-sm">
            Revoir
          </Link>
        )}
      </div>
      <div className="meter" aria-hidden="true">
        <span style={{ width: `${progress}%` }} />
      </div>
      <div className="path-reasons">
        {module.reasons.map((reason) => (
          <span key={reason} className="path-reason">
            {reason}
          </span>
        ))}
        <button type="button" className="btn btn-text btn-sm" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          <Icon name={open ? "chevronDown" : "chevronRight"} className="icon icon-sm" /> Leçons
        </button>
      </div>
      {open && (
        <ol className="path-lessons">
          {module.lessons.map((lesson) => (
            <li key={lesson.id} className={`lesson-${lesson.status}`}>
              <Icon name={lesson.status === "completed" ? "check" : lesson.status === "locked" ? "shield" : "book"} className="icon icon-sm" />
              {lesson.status === "locked" ? (
                <span>{lesson.title}</span>
              ) : (
                <Link to={`/cours/${module.course_id}/${lesson.id}`}>{lesson.title}</Link>
              )}
              <span className="muted small">
                {STATUS_LABEL[lesson.status]}
                {lesson.best_score != null && <> · {lesson.best_score} %</>} · {lesson.minutes} min
              </span>
            </li>
          ))}
        </ol>
      )}
    </li>
  );
}

/** The ordered modules of the path, with the extra practice the learner needs. */
export function LearningPathView({ compact = false }: { compact?: boolean }) {
  const { path, error } = useLearningPath();
  const { user } = useApp();

  if (error) return <p className="form-error">{error}</p>;
  if (!path) return <p className="muted">Chargement du parcours…</p>;

  const modules = compact ? path.modules.slice(0, 3) : path.modules;
  return (
    <div className="learning-path">
      {path.next && (
        <Link to={`/cours/${path.next.course_id}/${path.next.lesson_id}`} className="path-next">
          <Icon name="play" />
          <span>
            <small>Prochaine activité</small>
            <strong>{path.next.title}</strong>
            <span className="muted small">{path.next.module}</span>
          </span>
          <Icon name="arrowRight" className="icon icon-sm" />
        </Link>
      )}
      {!path.personalised && (
        <p className="path-hint muted small">
          Complétez vos objectifs dans <Link to="/profil">votre profil</Link> et passez le{" "}
          <Link to="/diagnostic">test de positionnement</Link> pour personnaliser ce parcours.
        </p>
      )}
      <ol className="path-modules">
        {modules.map((module, i) => (
          <ModuleCard key={module.course_id} module={module} index={i} expanded={!compact && i === 0} />
        ))}
      </ol>

      {!compact && path.extra_practice.length > 0 && (
        <div className="path-extra">
          <h3>
            <Icon name="target" className="icon icon-sm" /> Entraînement complémentaire
          </h3>
          <ul>
            {path.extra_practice.map((item) => {
              const query = new URLSearchParams({ agent: item.agent, ...(item.prompt ? { prompt: item.prompt } : {}) });
              return (
                <li key={`${item.kind}-${item.lesson_id ?? item.skill}`}>
                  <span>
                    <strong>{item.title}</strong>
                    <span className="muted small">{item.reason}</span>
                  </span>
                  <span className="path-extra-actions">
                    {item.kind === "lesson" && (
                      <Link to={`/cours/${item.course_id}/${item.lesson_id}`} className="btn btn-ghost btn-sm">
                        Revoir la leçon
                      </Link>
                    )}
                    <Link to={`/formation?${query}`} className="btn btn-primary btn-sm">
                      <Icon name="sparkle" className="icon icon-sm" /> S’exercer avec l’IA
                    </Link>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {!user && (
        <p className="path-hint muted small">Mode invité : créez un compte pour enregistrer votre progression dans le parcours.</p>
      )}
    </div>
  );
}
