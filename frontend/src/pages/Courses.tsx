import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AppShell, PageHeader } from "../components/AppShell";
import { Icon } from "../components/Icon";
import { getLang, tr } from "../i18n";
import { COVER_PHOTOS } from "../data/coverPhotos";
import { api } from "../lib/api";
import { useSpeechSynthesis } from "../lib/speech";
import { useApp } from "../state/AppContext";
import type { CourseDetail, CourseSummary, Lesson, LessonResult, LessonStatus, Option } from "../types";

const STATUS_LABEL: Record<CourseSummary["status"], string> = {
  not_started: "Nouveau",
  in_progress: "En cours",
  completed: "Terminé",
};

const COVER_GLYPH: Record<string, string> = {
  transversal: "▤",
  medecine: "✚",
  ingenierie: "⚙",
  sciences: "⚛",
  "sciences-sociales": "◎",
};

function pct(done: number, total: number) {
  return total ? Math.round((done / total) * 100) : 0;
}

/* ---------- Liste des cours ---------- */

export function CoursesPage() {
  const { user, openAccount } = useApp();
  const [data, setData] = useState<{ groups: Option[]; courses: CourseSummary[] } | null>(null);
  const [filter, setFilter] = useState<string>("all");
  const [error, setError] = useState("");

  useEffect(() => {
    api.courses().then(setData, (e: Error) => setError(e.message));
  }, [user]);

  const courses = (data?.courses ?? []).filter((c) =>
    filter === "all" ? true : filter === "recommended" ? c.recommended : c.group === filter
  );

  return (
    <AppShell>
      <PageHeader
        icon="book"
        photo={{ src: "/static/img/pages/cours.jpg", credit: "Dr. Marcus Gossler · CC BY-SA 3.0" }}
        title="Mes cours"
        subtitle="Continuez votre apprentissage et atteignez vos objectifs académiques."
      />
      {!user && (
        <div className="notice notice-warn courses-guest">
          <p>Vous pouvez lire tous les cours ; créez un compte gratuit pour enregistrer votre progression.</p>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => openAccount("register")}>
            Créer mon compte
          </button>
        </div>
      )}
      <div className="filter-tabs" role="tablist" aria-label="Filtrer les cours">
        {[{ id: "all", label: "Tous les cours" }, { id: "recommended", label: "Recommandés pour moi" }, ...(data?.groups ?? [])].map(
          (g) => (
            <button key={g.id} type="button" role="tab" aria-selected={filter === g.id} className="filter-tab" onClick={() => setFilter(g.id)}>
              {g.label}
            </button>
          )
        )}
      </div>
      {error && <p className="form-error">{error}</p>}
      {!data && !error && <p className="muted">Chargement…</p>}
      <div className="course-grid">
        {courses.map((course) => {
          const progress = pct(course.completed, course.lessons_count);
          const target = course.next_lesson_id ? `/cours/${course.id}/${course.next_lesson_id}` : `/cours/${course.id}`;
          return (
            <article key={course.id} className="course-card panel-card">
              <Link to={`/cours/${course.id}`} className={`course-cover cover-${course.cover % 4}`} aria-label={course.title}>
                {COVER_PHOTOS[course.id] ? (
                  <>
                    <img className="course-photo" src={COVER_PHOTOS[course.id].src} alt="" loading="lazy" decoding="async" />
                    <span className="course-credit">Photo : {COVER_PHOTOS[course.id].credit}</span>
                  </>
                ) : (
                  <span className="course-glyph" aria-hidden="true">
                    {COVER_GLYPH[course.group] ?? "✦"}
                  </span>
                )}
                <span className="badge badge-accent">{course.group_label}</span>
              </Link>
              <div className="course-body">
                <div className="course-meta">
                  <span className={`badge path-cat cat-${course.category}`}>Module {course.category}</span>
                  <span className={`badge ${course.status === "completed" ? "badge-success" : course.status === "in_progress" ? "badge-accent" : ""}`}>
                    {STATUS_LABEL[course.status]}
                  </span>
                  <span className="muted">{course.level}</span>
                </div>
                <h2>
                  <Link to={`/cours/${course.id}`}>{course.title}</Link>
                </h2>
                {getLang() === "fr" && <p className="muted course-fr">{course.title_fr}</p>}
                <p className="course-summary">{course.summary}</p>
                <div className="course-progress">
                  <span>
                    {course.completed}/{course.lessons_count} leçons · {course.minutes_total} min
                  </span>
                  <strong>{progress}%</strong>
                </div>
                <div className="meter">
                  <span style={{ width: `${progress}%` }} />
                </div>
                <Link to={target} className="btn btn-primary btn-sm btn-block">
                  {course.status === "not_started" ? "Commencer" : course.status === "completed" ? "Revoir" : "Continuer"}{" "}
                  <Icon name="arrowRight" className="icon icon-sm" />
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </AppShell>
  );
}

/* ---------- Sommaire du cours ---------- */

const LESSON_ICON: Record<LessonStatus, { icon: "check" | "play" | "clock" | "shield"; label: string }> = {
  completed: { icon: "check", label: "Terminée" },
  in_progress: { icon: "play", label: "En cours" },
  available: { icon: "clock", label: "Disponible" },
  locked: { icon: "shield", label: "Verrouillée" },
};

function LessonList({ course, current }: { course: CourseDetail; current?: string }) {
  return (
    <ol className="lesson-list">
      {course.lessons.map((lesson, i) => {
        const state = LESSON_ICON[lesson.status];
        const body = (
          <>
            <span className={`lesson-state state-${lesson.status}`} title={state.label}>
              <Icon name={state.icon} className="icon icon-sm" />
            </span>
            <span className="lesson-name">
              {i + 1}. {lesson.title}
              <small>
                {lesson.minutes} min{lesson.best_score != null ? ` · meilleur score ${lesson.best_score} %` : ""}
              </small>
            </span>
            {lesson.status === "in_progress" && <span className="badge badge-accent">En cours</span>}
          </>
        );
        return (
          <li key={lesson.id} aria-current={lesson.id === current ? "step" : undefined}>
            {lesson.status === "locked" ? (
              <span className="lesson-link is-locked" title="Terminez la leçon précédente pour la débloquer">
                {body}
              </span>
            ) : (
              <Link to={`/cours/${course.id}/${lesson.id}`} className="lesson-link">
                {body}
              </Link>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function CourseProgressHead({ course }: { course: CourseDetail }) {
  const progress = pct(course.completed, course.lessons_count);
  return (
    <div className="course-head-progress">
      <span>
        {course.completed}/{course.lessons_count} leçons
      </span>
      <div className="meter">
        <span style={{ width: `${progress}%` }} />
      </div>
      <strong>{progress}%</strong>
    </div>
  );
}

export function CourseDetailPage() {
  const { courseId = "" } = useParams();
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [error, setError] = useState("");
  const { user } = useApp();

  useEffect(() => {
    api.course(courseId).then(setCourse, (e: Error) => setError(e.message));
  }, [courseId, user]);

  if (error) {
    return (
      <AppShell>
        <PageHeader title="Cours introuvable" back={{ to: "/cours", label: "Mes cours" }} />
        <p className="form-error">{error}</p>
      </AppShell>
    );
  }
  if (!course) return <AppShell>Chargement…</AppShell>;

  const next = course.next_lesson_id;
  return (
    <AppShell>
      <PageHeader
        back={{ to: "/cours", label: "Mes cours" }}
        title={course.title}
        subtitle={getLang() === "fr" ? `${course.title_fr} · ${course.group_label} · ${course.level}` : `${tr(course.group_label)} · ${course.level}`}
        actions={
          next && (
            <Link to={`/cours/${course.id}/${next}`} className="btn btn-primary">
              {course.status === "not_started" ? "Commencer le cours" : "Continuer"} <Icon name="arrowRight" className="icon icon-sm" />
            </Link>
          )
        }
      />
      <div className="course-layout">
        <section className="panel-card">
          <h2 className="section-title">À propos de ce cours</h2>
          <p>{course.summary}</p>
          <CourseProgressHead course={course} />
          {course.status === "completed" && (
            <p className="notice notice-ok">Bravo, vous avez terminé ce cours !</p>
          )}
        </section>
        <aside className="panel-card">
          <h2 className="section-title">Leçons du cours</h2>
          <LessonList course={course} />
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

  useEffect(() => {
    setAnswers({});
    setResult(null);
    setError("");
  }, [lesson.id]);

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
  const complete = lesson.exercises.every((ex) => answers[ex.id]);

  return (
    <form className="exercise-form" onSubmit={submit}>
      <p className="muted">
        Validez la leçon avec au moins {lesson.pass_score} % de bonnes réponses. Vous pouvez recommencer autant de fois que
        nécessaire.
      </p>
      {lesson.exercises.map((ex, i) => {
        const correction = corrections.get(ex.id);
        return (
          <fieldset key={ex.id} className={`exercise${correction ? (correction.correct ? " is-correct" : " is-wrong") : ""}`}>
            <legend>
              {i + 1}. {ex.prompt}
            </legend>
            <div className="exercise-choices">
              {ex.choices.map((choice) => {
                const checked = answers[ex.id] === choice.id;
                const isAnswer = correction && correction.correct_choice === choice.id;
                return (
                  <label key={choice.id} className={`choice${checked ? " is-checked" : ""}${isAnswer ? " is-answer" : ""}`}>
                    <input
                      type="radio"
                      name={ex.id}
                      value={choice.id}
                      checked={checked}
                      disabled={Boolean(result)}
                      onChange={() => setAnswers((a) => ({ ...a, [ex.id]: choice.id }))}
                    />
                    <span>{choice.text}</span>
                  </label>
                );
              })}
            </div>
            {correction && (
              <p className="exercise-feedback">
                <Icon name={correction.correct ? "check" : "x"} className="icon icon-sm" />
                {correction.correct ? "Juste. " : `Réponse attendue : ${correction.correct_answer}. `}
                {correction.explanation}
              </p>
            )}
          </fieldset>
        );
      })}
      {result ? (
        <div className={`notice ${result.passed ? "notice-ok" : "notice-warn"} result-box`}>
          <p>
            <strong>Score : {result.score} %</strong> —{" "}
            {result.passed ? "leçon validée !" : `il faut ${result.pass_score} % pour valider.`}
            {!result.saved && " (mode invité : non enregistré)"}
          </p>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => { setResult(null); setAnswers({}); }}>
            <Icon name="refresh" className="icon icon-sm" /> Recommencer
          </button>
        </div>
      ) : (
        <button type="submit" className="btn btn-primary" disabled={!complete || busy}>
          Valider mes réponses
        </button>
      )}
      {error && <p className="form-error">{error}</p>}
    </form>
  );
}

export function LessonPage() {
  const { courseId = "", lessonId = "" } = useParams();
  const { user, updateProfile } = useApp();
  const navigate = useNavigate();
  const tts = useSpeechSynthesis();
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [tab, setTab] = useState<Tab>("lesson");
  const [error, setError] = useState("");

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
      <AppShell>
        <PageHeader title="Leçon indisponible" back={{ to: `/cours/${courseId}`, label: "Retour au cours" }} />
        <p className="notice notice-warn">{error}</p>
      </AppShell>
    );
  }
  if (!lesson) return <AppShell>Chargement…</AppShell>;

  const tabs: [Tab, string][] = [
    ["lesson", "Leçon"],
    ["vocabulary", "Vocabulaire & phrases"],
    ["exercises", "Exercices"],
    ["practice", "Pratiquer avec l’IA"],
  ];

  const nextLocked = course?.lessons.find((l) => l.id === lesson.next_lesson_id)?.status === "locked";

  function practise() {
    updateProfile({ preferredAgent: lesson!.practice.agent, journeyStep: "train" });
    navigate(`/formation?agent=${lesson!.practice.agent}&prompt=${encodeURIComponent(lesson!.practice.prompt)}`);
  }

  return (
    <AppShell>
      <nav className="breadcrumb" aria-label="Fil d’Ariane">
        <Link to="/cours">Mes cours</Link> <Icon name="chevronRight" className="icon icon-sm" />
        <Link to={`/cours/${courseId}`}>{lesson.course_title}</Link>
      </nav>
      <div className="lesson-title-row">
        <h1>{lesson.title}</h1>
        {course && <CourseProgressHead course={course} />}
      </div>

      <div className="course-layout">
        <div className="lesson-main">
          <section className="lesson-hero">
            <span className="badge badge-accent">
              Leçon {lesson.index} / {lesson.total} · {lesson.minutes} min
            </span>
            <h2>{lesson.title}</h2>
            <ul>
              {lesson.objectives.map((o) => (
                <li key={o}>
                  <Icon name="check" className="icon icon-sm" /> {o}
                </li>
              ))}
            </ul>
            {tts.supported && (
              <button
                type="button"
                className="btn btn-sm lesson-listen"
                onClick={() => (tts.speaking ? tts.stop() : tts.speak(lesson.phrases.map((p) => p.en).join(" ")))}
              >
                <Icon name={tts.speaking ? "stop" : "volume"} className="icon icon-sm" />
                {tts.speaking ? "Arrêter" : "Écouter les phrases clés"}
              </button>
            )}
          </section>

          <section className="panel-card">
            <div className="tabs lesson-tabs" role="tablist">
              {tabs.map(([id, label]) => (
                <button key={id} type="button" role="tab" className="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
                  {label}
                </button>
              ))}
            </div>

            <div role="tabpanel" className="lesson-panel">
              {tab === "lesson" && (
                <>
                  <p>{lesson.intro}</p>
                  <h3>Exemple : {lesson.example.title}</h3>
                  <blockquote className="lesson-example">
                    {lesson.example.text}
                    {tts.supported && (
                      <button type="button" className="btn btn-text btn-sm" onClick={() => tts.speak(lesson.example.text)}>
                        <Icon name="volume" className="icon icon-sm" /> Écouter
                      </button>
                    )}
                  </blockquote>
                  <h3>Pièges à éviter</h3>
                  <ul className="pitfalls">
                    {lesson.pitfalls.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                </>
              )}
              {tab === "vocabulary" && (
                <>
                  <h3>Vocabulaire</h3>
                  <div className="table-wrap">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Anglais</th>
                          <th>Français</th>
                          <th>Remarque</th>
                        </tr>
                      </thead>
                      <tbody>
                        {lesson.vocabulary.map((v) => (
                          <tr key={v.en}>
                            <td>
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
                  <ul className="phrase-list">
                    {lesson.phrases.map((p) => (
                      <li key={p.en}>
                        {tts.supported && (
                          <button type="button" className="icon-btn" onClick={() => tts.speak(p.en)} aria-label={`Écouter : ${p.en}`}>
                            <Icon name="volume" className="icon icon-sm" />
                          </button>
                        )}
                        <span>
                          <strong>{p.en}</strong>
                          <small>{p.usage}</small>
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {tab === "exercises" && <Exercises lesson={lesson} onDone={reloadCourse} />}
              {tab === "practice" && (
                <div className="practice-box">
                  <p>Mettez la leçon en pratique avec un agent IA, dans votre discipline :</p>
                  <blockquote className="lesson-example">{lesson.practice.prompt}</blockquote>
                  <button type="button" className="btn btn-primary" onClick={practise}>
                    Ouvrir l’agent <Icon name="arrowRight" className="icon icon-sm" />
                  </button>
                </div>
              )}
            </div>
          </section>
        </div>

        <aside className="panel-card lesson-aside">
          <h2 className="section-title">Leçons du cours</h2>
          {course ? <LessonList course={course} current={lesson.id} /> : <p className="muted">Chargement…</p>}
          <div className="lesson-nav">
            {lesson.previous_lesson_id && (
              <Link to={`/cours/${courseId}/${lesson.previous_lesson_id}`} className="btn btn-outline btn-sm">
                <Icon name="arrowLeft" className="icon icon-sm" /> Précédente
              </Link>
            )}
            {lesson.next_lesson_id &&
              (nextLocked ? (
                <button type="button" className="btn btn-primary btn-sm" disabled title="Validez les exercices pour débloquer la suite">
                  Leçon suivante <Icon name="shield" className="icon icon-sm" />
                </button>
              ) : (
                <Link to={`/cours/${courseId}/${lesson.next_lesson_id}`} className="btn btn-primary btn-sm">
                  Leçon suivante <Icon name="arrowRight" className="icon icon-sm" />
                </Link>
              ))}
          </div>
          {!user && <p className="muted lesson-guest">Mode invité : votre progression n’est pas enregistrée.</p>}
        </aside>
      </div>
    </AppShell>
  );
}
