import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AppShell, PageHeader } from "../components/AppShell";
import { Icon, type IconName } from "../components/Icon";
import { Badge, BentoGrid, CountUp, EmptyState, Skeleton, StaggerItem } from "../components/ui";
import { api } from "../lib/api";
import { useSpeechSynthesis } from "../lib/speech";
import { useApp } from "../state/AppContext";
import type { CourseDetail, CourseSummary, Lesson, LessonResult, LessonStatus, Option } from "../types";

const STATUS: Record<CourseSummary["status"], { label: string; tone: "neutral" | "primary" | "success"; icon: IconName }> = {
  not_started: { label: "Nouveau", tone: "neutral", icon: "star" },
  in_progress: { label: "En cours", tone: "primary", icon: "play" },
  completed: { label: "Terminé", tone: "success", icon: "circleCheck" },
};

const COURSE_GROUP_ICONS: Record<string, IconName> = {
  transversal: "presentation",
  medecine: "stetho",
  ingenierie: "cog",
  sciences: "atom",
  "sciences-sociales": "landmark",
};

function pct(done: number, total: number) {
  return total ? Math.round((done / total) * 100) : 0;
}

function courseAction(course: CourseSummary) {
  return {
    to: course.next_lesson_id ? `/cours/${course.id}/${course.next_lesson_id}` : `/cours/${course.id}`,
    label: course.status === "not_started" ? "Commencer" : course.status === "completed" ? "Revoir" : "Continuer",
  };
}

/* ---------- Liste des cours ---------- */

function CourseCard({ course }: { course: CourseSummary }) {
  const progress = pct(course.completed, course.lessons_count);
  const status = STATUS[course.status];
  const action = courseAction(course);
  return (
    <StaggerItem as="article" className="crs-card span-4">
      <div className="crs-cover" data-group={course.group}>
        <span className="overline">{course.group_label}</span>
        <span className="crs-cover-icon" aria-hidden="true">
          <Icon name={COURSE_GROUP_ICONS[course.group] ?? "bookText"} />
        </span>
        <span className="crs-level tabular" aria-label={`Niveau ${course.level}`}>
          {course.level}
        </span>
      </div>
      <div className="crs-body">
        <div className="crs-tags">
          <Badge tone={status.tone} icon={status.icon}>
            {status.label}
          </Badge>
          {course.recommended && (
            <Badge tone="gold" icon="star">
              Recommandé
            </Badge>
          )}
        </div>
        <h2 className="crs-title">
          <Link to={`/cours/${course.id}`} className="crs-stretched">
            {course.title}
          </Link>
        </h2>
        <p className="crs-fr">{course.title_fr}</p>
        <p className="crs-summary">{course.summary}</p>
        <div className="crs-foot">
          {course.status === "not_started" ? (
            <span className="crs-meta tabular">
              {course.lessons_count} leçons · {course.minutes_total} min
            </span>
          ) : (
            <div className="crs-progress">
              <span className="crs-meta tabular">
                {course.completed}/{course.lessons_count} leçons · {progress} %
              </span>
              <div className="bar" aria-hidden="true">
                <span style={{ width: `${progress}%` }} />
              </div>
            </div>
          )}
          <Link to={action.to} className="crs-action">
            {action.label}
            <span className="sr-only"> : {course.title}</span>
            <Icon name="arrowRight" className="icon icon-sm" />
          </Link>
        </div>
      </div>
    </StaggerItem>
  );
}

function CourseSkeletons() {
  return (
    <div className="bento crs-grid" aria-busy="true" aria-label="Chargement des cours">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="crs-card span-4 is-skeleton">
          <Skeleton height={132} radius={0} />
          <div className="crs-body">
            <Skeleton width="40%" height={20} />
            <Skeleton width="80%" height={22} />
            <Skeleton height={14} />
            <Skeleton width="70%" height={14} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function CoursesPage() {
  const { user, openAccount } = useApp();
  const [data, setData] = useState<{ groups: Option[]; courses: CourseSummary[] } | null>(null);
  const [filter, setFilter] = useState<string>("all");
  const [error, setError] = useState("");

  useEffect(() => {
    api.courses().then(setData, (e: Error) => setError(e.message));
  }, [user]);

  const all = data?.courses ?? [];
  const matches = (id: string) => (c: CourseSummary) => (id === "all" ? true : id === "recommended" ? c.recommended : c.group === id);
  const courses = all.filter(matches(filter));
  const filters = [{ id: "all", label: "Tous les cours" }, { id: "recommended", label: "Recommandés pour moi" }, ...(data?.groups ?? [])];
  const resume = all.find((c) => c.status === "in_progress" && c.next_lesson_id);

  return (
    <AppShell>
      <PageHeader title="Mes cours" subtitle="Des parcours courts pour enseigner, publier et échanger en anglais dans votre discipline." />

      {resume && (
        <section className="crs-resume" aria-labelledby="crs-resume-title">
          <div>
            <p className="overline">Reprendre où vous en étiez</p>
            <h2 id="crs-resume-title" className="crs-resume-title">
              {resume.title}
            </h2>
            <p className="crs-resume-meta tabular">
              {resume.completed}/{resume.lessons_count} leçons · {pct(resume.completed, resume.lessons_count)} %
            </p>
          </div>
          <div className="bar crs-resume-bar" aria-hidden="true">
            <span style={{ width: `${pct(resume.completed, resume.lessons_count)}%` }} />
          </div>
          <Link to={courseAction(resume).to} className="btn btn-gold">
            Continuer la leçon <Icon name="arrowRight" className="icon icon-sm" />
          </Link>
        </section>
      )}

      {!user && (
        <div className="crs-guest" role="note">
          <Icon name="info" />
          <p>Tous les cours sont en accès libre. Créez un compte gratuit pour enregistrer votre progression et débloquer le suivi.</p>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => openAccount("register")}>
            Créer mon compte
          </button>
        </div>
      )}

      <div className="crs-filters" role="group" aria-label="Filtrer les cours">
        {filters.map((g) => {
          const count = all.filter(matches(g.id)).length;
          return (
            <button key={g.id} type="button" className="crs-filter" aria-pressed={filter === g.id} onClick={() => setFilter(g.id)}>
              {g.label}
              {data && <span className="crs-filter-count tabular">{count}</span>}
            </button>
          );
        })}
      </div>

      {error && (
        <EmptyState icon="alert" title="Impossible de charger les cours">
          {error}
        </EmptyState>
      )}
      {!data && !error && <CourseSkeletons />}
      {data &&
        (courses.length ? (
          <BentoGrid key={filter} className="crs-grid">
            {courses.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </BentoGrid>
        ) : (
          <EmptyState
            icon="bookText"
            title="Aucun cours dans cette catégorie"
            action={
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setFilter("all")}>
                Voir tous les cours
              </button>
            }
          >
            {filter === "recommended" ? "Passez le test de niveau pour obtenir des recommandations." : "D’autres cours arrivent bientôt."}
          </EmptyState>
        ))}
    </AppShell>
  );
}

/* ---------- Sommaire du cours ---------- */

const LESSON_STATE: Record<LessonStatus, { icon: IconName; label: string }> = {
  completed: { icon: "check", label: "Terminée" },
  in_progress: { icon: "play", label: "En cours" },
  available: { icon: "circleCheck", label: "Disponible" },
  locked: { icon: "lock", label: "Verrouillée" },
};

function LessonOutline({ course, current, compact = false }: { course: CourseDetail; current?: string; compact?: boolean }) {
  return (
    <ol className={`crs-outline${compact ? " is-compact" : ""}`}>
      {course.lessons.map((lesson, i) => {
        const state = LESSON_STATE[lesson.status];
        const isCurrent = lesson.id === current;
        const body = (
          <>
            <span className="crs-outline-index tabular">{String(i + 1).padStart(2, "0")}</span>
            <span className="crs-outline-copy">
              <strong>{lesson.title}</strong>
              <small className="tabular">
                {lesson.minutes} min
                {lesson.best_score != null && ` · meilleur score ${lesson.best_score} %`}
                {lesson.status === "locked" && " · terminez la leçon précédente"}
              </small>
            </span>
            <span className={`crs-state state-${lesson.status}`}>
              <Icon name={state.icon} className="icon icon-sm" />
              <span className={compact ? "sr-only" : undefined}>{state.label}</span>
            </span>
          </>
        );
        return (
          <li key={lesson.id} aria-current={isCurrent ? "step" : undefined} className={isCurrent ? "is-current" : undefined}>
            {lesson.status === "locked" ? (
              <span className="crs-outline-row is-locked">{body}</span>
            ) : (
              <Link to={`/cours/${course.id}/${lesson.id}`} className="crs-outline-row">
                {body}
              </Link>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function CourseDetailPage() {
  const { courseId = "" } = useParams();
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [error, setError] = useState("");
  const { user, openAccount } = useApp();

  useEffect(() => {
    api.course(courseId).then(setCourse, (e: Error) => setError(e.message));
  }, [courseId, user]);

  if (error) {
    return (
      <AppShell>
        <PageHeader title="Cours introuvable" back={{ to: "/cours", label: "Mes cours" }} />
        <EmptyState icon="alert" title="Ce cours n’est pas disponible" action={<Link to="/cours" className="btn btn-secondary btn-sm">Voir les cours</Link>}>
          {error}
        </EmptyState>
      </AppShell>
    );
  }
  if (!course) {
    return (
      <AppShell>
        <div className="crs-loading" aria-busy="true" aria-label="Chargement du cours">
          <Skeleton width={120} height={14} />
          <Skeleton width="60%" height={44} />
          <Skeleton width="80%" height={18} />
          <Skeleton height={240} radius={18} />
        </div>
      </AppShell>
    );
  }

  const next = course.next_lesson_id;
  const progress = pct(course.completed, course.lessons_count);
  return (
    <AppShell crumbs={[course.title]}>
      <header className="crs-hero" data-group={course.group}>
        <Link to="/cours" className="back-link-inline">
          <Icon name="arrowLeft" className="icon icon-sm" /> Mes cours
        </Link>
        <p className="overline">
          {course.group_label} · niveau {course.level}
        </p>
        <h1 className="crs-hero-title">{course.title}</h1>
        <p className="crs-hero-fr">{course.title_fr}</p>
        <p className="crs-hero-summary">{course.summary}</p>
        <div className="crs-hero-actions">
          {next && (
            <Link to={`/cours/${course.id}/${next}`} className="btn btn-primary">
              {course.status === "not_started" ? "Commencer le cours" : "Continuer"} <Icon name="arrowRight" className="icon icon-sm" />
            </Link>
          )}
          <Badge tone={STATUS[course.status].tone} icon={STATUS[course.status].icon}>
            {STATUS[course.status].label}
          </Badge>
        </div>
        <dl className="crs-facts">
          <div>
            <dt>Leçons</dt>
            <dd className="tabular">{course.lessons_count}</dd>
          </div>
          <div>
            <dt>Durée</dt>
            <dd className="tabular">{course.minutes_total} min</dd>
          </div>
          <div>
            <dt>Niveau</dt>
            <dd className="tabular">{course.level}</dd>
          </div>
          <div>
            <dt>Discipline</dt>
            <dd>{course.group_label}</dd>
          </div>
        </dl>
      </header>

      <div className="crs-layout">
        <section className="tile" aria-labelledby="crs-program">
          <h2 id="crs-program" className="tile-title">
            Programme du cours
          </h2>
          <LessonOutline course={course} />
        </section>
        <aside className="crs-aside">
          <section className="tile">
            <p className="overline">Ma progression</p>
            <p className="kpi">
              <CountUp value={progress} />
              <span className="kpi-suffix">%</span>
            </p>
            <div className="bar" aria-hidden="true">
              <span style={{ width: `${progress}%` }} />
            </div>
            <p className="muted tabular">
              {course.completed} leçon(s) validée(s) sur {course.lessons_count}
            </p>
            {course.status === "completed" && (
              <p className="crs-done">
                <Icon name="award" /> Bravo, vous avez terminé ce cours ! Les certifications arrivent bientôt.
              </p>
            )}
            {!user && (
              <p className="crs-guest-note">
                Mode invité : la progression n’est pas enregistrée.{" "}
                <button type="button" className="link-btn" onClick={() => openAccount("register")}>
                  Créer un compte
                </button>
              </p>
            )}
          </section>
        </aside>
      </div>
    </AppShell>
  );
}

/* ---------- Leçon ---------- */

type Tab = "lesson" | "vocabulary" | "exercises" | "practice";

function Exercises({ lesson, onDone }: { lesson: Lesson; onDone: () => void }) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<LessonResult | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setAnswers({});
    setResult(null);
    setError("");
  }, [lesson.id]);

  useEffect(() => {
    if (result) resultRef.current?.focus();
  }, [result]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await api.submitLesson(lesson.course_id, lesson.id, answers);
      setResult(res);
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Correction impossible.");
    } finally {
      setBusy(false);
    }
  }

  const corrections = new Map(result?.corrections.map((c) => [c.id, c]));
  const answered = lesson.exercises.filter((ex) => answers[ex.id]).length;
  const complete = answered === lesson.exercises.length;

  return (
    <form className="lsn-exercises" onSubmit={submit}>
      <p className="lsn-hint">
        <Icon name="info" className="icon icon-sm" />
        Validez la leçon avec au moins {lesson.pass_score} % de bonnes réponses. Vous pouvez recommencer autant de fois que nécessaire.
      </p>
      {lesson.exercises.map((ex, i) => {
        const correction = corrections.get(ex.id);
        return (
          <fieldset key={ex.id} className={`lsn-question${correction ? (correction.correct ? " is-correct" : " is-wrong") : ""}`}>
            <legend>
              <span className="lsn-question-index tabular">{i + 1}</span>
              {ex.prompt}
            </legend>
            <div className="lsn-choices">
              {ex.choices.map((choice) => {
                const checked = answers[ex.id] === choice.id;
                const isAnswer = correction && correction.correct_choice === choice.id;
                return (
                  <label key={choice.id} className={`lsn-choice${checked ? " is-checked" : ""}${isAnswer ? " is-answer" : ""}`}>
                    <input
                      type="radio"
                      name={ex.id}
                      value={choice.id}
                      checked={checked}
                      disabled={Boolean(result)}
                      onChange={() => setAnswers((a) => ({ ...a, [ex.id]: choice.id }))}
                    />
                    <span>{choice.text}</span>
                    {isAnswer && <Icon name="check" className="icon icon-sm lsn-choice-mark" />}
                  </label>
                );
              })}
            </div>
            {correction && (
              <p className="lsn-feedback">
                <Icon name={correction.correct ? "circleCheck" : "alert"} className="icon icon-sm" />
                <span>
                  <strong>{correction.correct ? "Juste." : `Réponse attendue : ${correction.correct_answer}.`}</strong> {correction.explanation}
                </span>
              </p>
            )}
          </fieldset>
        );
      })}
      {result ? (
        <div ref={resultRef} tabIndex={-1} className={`lsn-result${result.passed ? " is-passed" : ""}`} role="status">
          <p className="lsn-result-score tabular">
            {result.score}
            <small> %</small>
          </p>
          <div>
            <strong>{result.passed ? "Leçon validée !" : `Il faut ${result.pass_score} % pour valider.`}</strong>
            <p className="muted">
              {result.passed ? "La leçon suivante est débloquée." : "Relisez les explications puis réessayez."}
              {!result.saved && " Mode invité : résultat non enregistré."}
            </p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setResult(null); setAnswers({}); }}>
            <Icon name="refresh" className="icon icon-sm" /> Recommencer
          </button>
        </div>
      ) : (
        <div className="lsn-submit">
          <span className="muted tabular">
            {answered}/{lesson.exercises.length} réponse(s)
          </span>
          <button type="submit" className="btn btn-primary" disabled={!complete || busy} aria-busy={busy}>
            {busy ? "Correction…" : "Valider mes réponses"}
          </button>
        </div>
      )}
      {error && <p className="form-error">{error}</p>}
    </form>
  );
}

const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: "lesson", label: "Leçon", icon: "bookText" },
  { id: "vocabulary", label: "Vocabulaire & phrases", icon: "languages" },
  { id: "exercises", label: "Exercices", icon: "listChecks" },
  { id: "practice", label: "Pratiquer avec l’IA", icon: "sparkle" },
];

export function LessonPage() {
  const { courseId = "", lessonId = "" } = useParams();
  const { user, updateProfile } = useApp();
  const navigate = useNavigate();
  const tts = useSpeechSynthesis();
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [tab, setTab] = useState<Tab>("lesson");
  const [error, setError] = useState("");
  const tabsId = useId();
  const tabRefs = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({});

  const reloadCourse = useCallback(() => {
    api.course(courseId).then(setCourse, () => undefined);
  }, [courseId]);

  useEffect(() => {
    setLesson(null);
    setError("");
    setTab("lesson");
    tts.stop();
    api.lesson(courseId, lessonId).then(
      (l) => {
        setLesson(l);
        if (user && l.status === "available") api.startLesson(courseId, lessonId).then(reloadCourse, () => undefined);
      },
      (e: Error) => setError(e.message)
    );
    reloadCourse();
  }, [courseId, lessonId, user, reloadCourse]); // tts.stop est stable : volontairement hors dépendances

  if (error) {
    return (
      <AppShell focus>
        <PageHeader title="Leçon indisponible" back={{ to: `/cours/${courseId}`, label: "Retour au cours" }} />
        <EmptyState icon="lock" title="Cette leçon n’est pas encore accessible">
          {error}
        </EmptyState>
      </AppShell>
    );
  }
  if (!lesson) {
    return (
      <AppShell focus>
        <div className="crs-loading" aria-busy="true" aria-label="Chargement de la leçon">
          <Skeleton width={160} height={14} />
          <Skeleton width="55%" height={44} />
          <Skeleton height={320} radius={18} />
        </div>
      </AppShell>
    );
  }

  const nextLocked = course?.lessons.find((l) => l.id === lesson.next_lesson_id)?.status === "locked";

  function practise() {
    updateProfile({ preferredAgent: lesson!.practice.agent, journeyStep: "train" });
    navigate(`/formation?agent=${lesson!.practice.agent}&prompt=${encodeURIComponent(lesson!.practice.prompt)}`);
  }

  function onTabKey(event: KeyboardEvent<HTMLDivElement>) {
    const i = TABS.findIndex((t) => t.id === tab);
    const to =
      event.key === "ArrowRight" ? (i + 1) % TABS.length
      : event.key === "ArrowLeft" ? (i - 1 + TABS.length) % TABS.length
      : event.key === "Home" ? 0
      : event.key === "End" ? TABS.length - 1
      : -1;
    if (to < 0) return;
    event.preventDefault();
    setTab(TABS[to].id);
    tabRefs.current[TABS[to].id]?.focus();
  }

  return (
    <AppShell focus crumbs={[lesson.course_title, lesson.title]}>
      <div className="lsn">
        <div className="lsn-main">
          <header className="lsn-head">
            <p className="overline tabular">
              Leçon {lesson.index} sur {lesson.total} · {lesson.minutes} min
            </p>
            <h1 className="lsn-title">{lesson.title}</h1>
            <ol className="lsn-steps" aria-label={`Leçon ${lesson.index} sur ${lesson.total}`}>
              {Array.from({ length: lesson.total }, (_, i) => {
                const status = course?.lessons[i]?.status;
                return (
                  <li
                    key={i}
                    className={`${i + 1 === lesson.index ? "is-current" : ""}${status === "completed" ? " is-done" : ""}`}
                    aria-hidden="true"
                  />
                );
              })}
            </ol>
          </header>

          <section className="lsn-objectives" aria-labelledby="lsn-objectives-title">
            <div className="lsn-objectives-head">
              <h2 id="lsn-objectives-title" className="tile-title">
                Objectifs de la leçon
              </h2>
              {tts.supported && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  aria-pressed={tts.speaking}
                  onClick={() => (tts.speaking ? tts.stop() : tts.speak(lesson.phrases.map((p) => p.en).join(" ")))}
                >
                  <Icon name={tts.speaking ? "stop" : "volume"} className="icon icon-sm" />
                  {tts.speaking ? "Arrêter" : "Écouter les phrases clés"}
                </button>
              )}
            </div>
            <ul>
              {lesson.objectives.map((o) => (
                <li key={o}>
                  <Icon name="check" className="icon icon-sm" /> {o}
                </li>
              ))}
            </ul>
          </section>

          <div className="lsn-tabs" role="tablist" aria-label="Contenu de la leçon" onKeyDown={onTabKey}>
            {TABS.map((t) => (
              <button
                key={t.id}
                ref={(el) => {
                  tabRefs.current[t.id] = el;
                }}
                id={`${tabsId}-tab-${t.id}`}
                type="button"
                role="tab"
                className={`lsn-tab${t.id === "practice" ? " is-ai" : ""}`}
                aria-selected={tab === t.id}
                aria-controls={`${tabsId}-panel`}
                tabIndex={tab === t.id ? 0 : -1}
                onClick={() => setTab(t.id)}
              >
                <Icon name={t.icon} className="icon icon-sm" />
                {t.label}
              </button>
            ))}
          </div>

          <div id={`${tabsId}-panel`} role="tabpanel" aria-labelledby={`${tabsId}-tab-${tab}`} className="lsn-panel" tabIndex={0}>
            {tab === "lesson" && (
              <div className="lsn-prose">
                <p className="lsn-intro">{lesson.intro}</p>
                <h3>Exemple : {lesson.example.title}</h3>
                <figure className="lsn-example">
                  <blockquote lang="en">{lesson.example.text}</blockquote>
                  {tts.supported && (
                    <button type="button" className="btn btn-text btn-sm" onClick={() => tts.speak(lesson.example.text)}>
                      <Icon name="volume" className="icon icon-sm" /> Écouter l’exemple
                    </button>
                  )}
                </figure>
                <h3>Pièges à éviter</h3>
                <ul className="lsn-pitfalls">
                  {lesson.pitfalls.map((p) => (
                    <li key={p}>
                      <Icon name="alert" className="icon icon-sm" />
                      <span>{p}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {tab === "vocabulary" && (
              <div className="lsn-prose">
                <h3>Vocabulaire</h3>
                <div className="table-wrap">
                  <table className="lsn-vocab">
                    <thead>
                      <tr>
                        <th scope="col">Anglais</th>
                        <th scope="col">Français</th>
                        <th scope="col">Remarque</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lesson.vocabulary.map((v) => (
                        <tr key={v.en}>
                          <td lang="en">
                            <strong>{v.en}</strong>
                          </td>
                          <td>{v.fr}</td>
                          <td className="muted">{v.note}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <h3>Phrases utiles</h3>
                <ul className="lsn-phrases">
                  {lesson.phrases.map((p) => (
                    <li key={p.en}>
                      {tts.supported && (
                        <button type="button" className="icon-btn" onClick={() => tts.speak(p.en)} aria-label={`Écouter : ${p.en}`}>
                          <Icon name="volume" className="icon icon-sm" />
                        </button>
                      )}
                      <span>
                        <strong lang="en">{p.en}</strong>
                        <small>{p.usage}</small>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {tab === "exercises" && <Exercises lesson={lesson} onDone={reloadCourse} />}
            {tab === "practice" && (
              <div className="lsn-practice">
                <span className="tile-icon" aria-hidden="true">
                  <Icon name="sparkle" />
                </span>
                <div>
                  <h3>Mettez la leçon en pratique avec un agent IA</h3>
                  <p className="muted">L’agent reprend cette consigne, adaptée à votre discipline :</p>
                  <blockquote className="lsn-practice-prompt">{lesson.practice.prompt}</blockquote>
                  <button type="button" className="btn btn-primary" onClick={practise}>
                    Ouvrir l’agent <Icon name="arrowRight" className="icon icon-sm" />
                  </button>
                </div>
              </div>
            )}
          </div>

          <nav className="lsn-footer" aria-label="Navigation entre les leçons">
            {lesson.previous_lesson_id ? (
              <Link to={`/cours/${courseId}/${lesson.previous_lesson_id}`} className="btn btn-secondary">
                <Icon name="arrowLeft" className="icon icon-sm" /> Précédente
              </Link>
            ) : (
              <Link to={`/cours/${courseId}`} className="btn btn-secondary">
                <Icon name="arrowLeft" className="icon icon-sm" /> Sommaire
              </Link>
            )}
            <span className="lsn-footer-status">
              {!user ? "Mode invité : progression non enregistrée" : lesson.status === "completed" ? "Leçon validée" : "Validez les exercices pour progresser"}
            </span>
            {lesson.next_lesson_id ? (
              nextLocked ? (
                <button type="button" className="btn btn-primary" disabled aria-describedby={`${tabsId}-locked`}>
                  Leçon suivante <Icon name="lock" className="icon icon-sm" />
                  <span id={`${tabsId}-locked`} className="sr-only">
                    Validez les exercices pour débloquer la suite
                  </span>
                </button>
              ) : (
                <Link to={`/cours/${courseId}/${lesson.next_lesson_id}`} className="btn btn-primary">
                  Leçon suivante <Icon name="arrowRight" className="icon icon-sm" />
                </Link>
              )
            ) : (
              <Link to={`/cours/${courseId}`} className="btn btn-primary">
                Terminer le cours <Icon name="check" className="icon icon-sm" />
              </Link>
            )}
          </nav>
        </div>

        <aside className="lsn-aside">
          <div className="tile">
            <p className="overline">Sommaire</p>
            <h2 className="tile-title">
              <Link to={`/cours/${courseId}`}>{lesson.course_title}</Link>
            </h2>
            {course ? <LessonOutline course={course} current={lesson.id} compact /> : <Skeleton height={160} />}
          </div>
        </aside>
      </div>
    </AppShell>
  );
}
