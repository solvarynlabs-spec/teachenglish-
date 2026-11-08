import { useCallback, useEffect, useState } from "react";
import { locale } from "../../i18n";
import { api } from "../../lib/api";
import type { ContentCourse, ContentDetail, ContentExercise, ContentLesson, ContentMeta, ContentSummary } from "../../types";
import { Icon } from "../Icon";

const STATUS_LABEL: Record<string, string> = { published: "Publié", draft: "Brouillon", archived: "Archivé" };

const lines = (items: string[]) => items.join("\n");
const fromLines = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean);

function slugify(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function emptyExercise(lessonId: string, index: number): ContentExercise {
  return {
    id: `${lessonId}-${index + 1}-${Math.random().toString(36).slice(2, 6)}`.slice(0, 40),
    prompt: "",
    choices: [
      { id: "a", text: "" },
      { id: "b", text: "" },
      { id: "c", text: "" },
    ],
    answer: "a",
    explanation: "",
  };
}

function emptyLesson(index: number): ContentLesson {
  const id = `lesson-${index + 1}`;
  return {
    id,
    title: "",
    minutes: 12,
    objectives: [],
    intro: "",
    vocabulary: [],
    phrases: [],
    example: { title: "", text: "" },
    pitfalls: [],
    exercises: [emptyExercise(id, 0)],
    practice: { agent: "speaking", prompt: "" },
  };
}

function emptyCourse(): ContentCourse {
  return {
    id: "",
    title: "",
    title_fr: "",
    group: "transversal",
    category: "A",
    domains: [],
    level: "B1 → B2",
    summary: "",
    cover: 0,
    lessons: [emptyLesson(0)],
  };
}

/** Course, module, lesson and exercise management (SRS §4.13), for instructors and administrators. */
export function ContentAdmin({ onError }: { onError: (message: string) => void }) {
  const [courses, setCourses] = useState<ContentSummary[]>([]);
  const [meta, setMeta] = useState<ContentMeta | null>(null);
  const [editing, setEditing] = useState<{ detail: ContentDetail | null; data: ContentCourse; isNew: boolean } | null>(null);

  const load = useCallback(() => api.contentCourses().then(setCourses, (e) => onError(e.message)), [onError]);
  useEffect(() => {
    load();
    api.contentMeta().then(setMeta, (e) => onError(e.message));
  }, [load, onError]);

  async function open(id: string) {
    onError("");
    try {
      const detail = await api.contentCourse(id);
      setEditing({ detail, data: detail.data, isNew: false });
    } catch (e) {
      onError(e instanceof Error ? e.message : "Cours introuvable.");
    }
  }

  if (editing && meta) {
    return (
      <CourseEditor
        key={editing.detail?.id ?? "new"}
        initial={editing}
        meta={meta}
        onError={onError}
        onClose={() => {
          setEditing(null);
          load();
        }}
      />
    );
  }

  return (
    <div className="content-admin">
      <div className="content-admin-head">
        <p className="muted small">
          Les modifications sont enregistrées en brouillon : les apprenants ne les voient qu’après validation et publication.
        </p>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditing({ detail: null, data: emptyCourse(), isNew: true })}>
          <Icon name="plus" className="icon icon-sm" /> Nouveau cours
        </button>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Cours</th>
              <th>Module</th>
              <th>Leçons</th>
              <th>Statut</th>
              <th>Validé le</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {courses.map((c) => (
              <tr key={c.id}>
                <td>
                  <strong>{c.title}</strong>
                  <small className="muted">
                    {c.id} · {c.origin === "base" ? "catalogue d’origine" : "créé sur la plateforme"}
                  </small>
                </td>
                <td>
                  <span className={`badge path-cat cat-${c.category}`}>Module {c.category}</span>
                </td>
                <td>{c.lessons}</td>
                <td>
                  <span className={`badge ${c.status === "published" ? "badge-success" : c.status === "archived" ? "" : "badge-warning"}`}>
                    {STATUS_LABEL[c.status] ?? c.status}
                  </span>
                  {c.has_draft && <span className="badge badge-warning">Brouillon en cours</span>}
                </td>
                <td>{c.validated_at ? new Date(c.validated_at).toLocaleDateString(locale()) : "—"}</td>
                <td>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => open(c.id)}>
                    <Icon name="pen" className="icon icon-sm" /> Modifier
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CourseEditor({
  initial,
  meta,
  onError,
  onClose,
}: {
  initial: { detail: ContentDetail | null; data: ContentCourse; isNew: boolean };
  meta: ContentMeta;
  onError: (message: string) => void;
  onClose: () => void;
}) {
  const [data, setData] = useState<ContentCourse>(initial.data);
  const [detail, setDetail] = useState<ContentDetail | null>(initial.detail);
  const [isNew, setIsNew] = useState(initial.isNew);
  const [openLesson, setOpenLesson] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const set = <K extends keyof ContentCourse>(key: K, value: ContentCourse[K]) => setData((d) => ({ ...d, [key]: value }));
  const setLesson = (index: number, lesson: ContentLesson) =>
    setData((d) => ({ ...d, lessons: d.lessons.map((l, i) => (i === index ? lesson : l)) }));

  async function run(action: () => Promise<ContentDetail | unknown>, message: string) {
    setBusy(true);
    onError("");
    setNotice("");
    try {
      const result = await action();
      if (result && typeof result === "object" && "data" in (result as ContentDetail)) {
        const next = result as ContentDetail;
        setDetail(next);
        setData(next.data);
        setIsNew(false);
      }
      setNotice(message);
    } catch (e) {
      onError(e instanceof Error ? e.message : "Action impossible.");
    } finally {
      setBusy(false);
    }
  }

  const save = () =>
    run(
      () => (isNew ? api.contentCreate({ ...data, id: data.id || slugify(data.title) }) : api.contentSave(data.id, data)),
      "Brouillon enregistré."
    );

  function moveLesson(index: number, delta: number) {
    const target = index + delta;
    if (target < 0 || target >= data.lessons.length) return;
    const lessons = [...data.lessons];
    [lessons[index], lessons[target]] = [lessons[target], lessons[index]];
    set("lessons", lessons);
    setOpenLesson(target);
  }

  return (
    <div className="course-editor">
      <div className="course-editor-head">
        <button type="button" className="btn btn-text btn-sm" onClick={onClose}>
          <Icon name="arrowLeft" className="icon icon-sm" /> Retour à la liste
        </button>
        <div className="course-editor-status">
          {detail?.archived && <span className="badge">Archivé</span>}
          {detail?.has_draft && <span className="badge badge-warning">Brouillon non publié</span>}
          {detail?.validated_at && (
            <span className="muted small">Validé et publié le {new Date(detail.validated_at).toLocaleString(locale())}</span>
          )}
        </div>
      </div>

      <section className="panel-card editor-section">
        <h2>Cours</h2>
        <div className="field-row">
          <label className="field">
            Identifiant
            <input
              className="input"
              value={data.id}
              disabled={!isNew}
              placeholder="ex. english-for-chemistry"
              onChange={(e) => set("id", slugify(e.target.value))}
            />
          </label>
          <label className="field">
            Niveau
            <input className="input" value={data.level} onChange={(e) => set("level", e.target.value)} />
          </label>
        </div>
        <div className="field-row">
          <label className="field">
            Titre (anglais)
            <input className="input" lang="en" value={data.title} onChange={(e) => set("title", e.target.value)} />
          </label>
          <label className="field">
            Titre (français)
            <input className="input" value={data.title_fr} onChange={(e) => set("title_fr", e.target.value)} />
          </label>
        </div>
        <div className="field-row">
          <label className="field">
            Module
            <select className="select" value={data.category} onChange={(e) => set("category", e.target.value)}>
              {meta.modules.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.id} · {m.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Onglet du catalogue
            <select className="select" value={data.group} onChange={(e) => set("group", e.target.value)}>
              {meta.groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="field">
          Résumé
          <textarea className="textarea" rows={2} value={data.summary} onChange={(e) => set("summary", e.target.value)} />
        </label>
        <fieldset className="field objective-set">
          <legend>Disciplines concernées</legend>
          <div className="objective-grid">
            {meta.domains.map((d) => {
              const checked = data.domains.includes(d.id);
              return (
                <label key={d.id} className={`objective-chip${checked ? " is-checked" : ""}`}>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => set("domains", e.target.checked ? [...data.domains, d.id] : data.domains.filter((x) => x !== d.id))}
                  />
                  <span>{d.label}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      </section>

      <section className="panel-card editor-section">
        <div className="panel-card-head">
          <h2>Leçons ({data.lessons.length})</h2>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              set("lessons", [...data.lessons, emptyLesson(data.lessons.length)]);
              setOpenLesson(data.lessons.length);
            }}
          >
            <Icon name="plus" className="icon icon-sm" /> Ajouter une leçon
          </button>
        </div>
        <ol className="lesson-editor-list">
          {data.lessons.map((lesson, index) => (
            <li key={index} className={openLesson === index ? "is-open" : ""}>
              <div className="lesson-editor-head">
                <button type="button" className="btn btn-text btn-sm" onClick={() => setOpenLesson(openLesson === index ? -1 : index)}>
                  <Icon name={openLesson === index ? "chevronDown" : "chevronRight"} className="icon icon-sm" />
                  {index + 1}. {lesson.title || "Nouvelle leçon"}
                </button>
                <span className="lesson-editor-tools">
                  <button type="button" className="btn btn-text btn-sm" aria-label="Monter" onClick={() => moveLesson(index, -1)} disabled={index === 0}>
                    ↑
                  </button>
                  <button
                    type="button"
                    className="btn btn-text btn-sm"
                    aria-label="Descendre"
                    onClick={() => moveLesson(index, 1)}
                    disabled={index === data.lessons.length - 1}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="btn btn-text btn-sm"
                    onClick={() => set("lessons", data.lessons.filter((_, i) => i !== index))}
                    disabled={data.lessons.length === 1}
                  >
                    <Icon name="x" className="icon icon-sm" /> Supprimer
                  </button>
                </span>
              </div>
              {openLesson === index && (
                <LessonEditor lesson={lesson} agents={meta.agents} onChange={(l) => setLesson(index, l)} />
              )}
            </li>
          ))}
        </ol>
      </section>

      <div className="editor-actions">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={save}>
          {busy && <span className="spinner" aria-hidden="true" />} Enregistrer le brouillon
        </button>
        {!isNew && detail?.has_draft && (
          <>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => run(() => api.contentPublish(data.id), "Cours validé et publié.")}>
              <Icon name="check" className="icon icon-sm" /> Valider et publier
            </button>
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => run(async () => {
              await api.contentDiscard(data.id);
              return api.contentCourse(data.id).catch(() => null);
            }, "Brouillon abandonné.")}>
              Abandonner le brouillon
            </button>
          </>
        )}
        {!isNew && detail && (
          <button
            type="button"
            className="btn btn-ghost"
            disabled={busy}
            onClick={() => run(() => api.contentArchive(data.id, !detail.archived), detail.archived ? "Cours réactivé." : "Cours archivé.")}
          >
            {detail.archived ? "Réactiver" : "Archiver"}
          </button>
        )}
        {!isNew && detail?.origin === "base" && (
          <button
            type="button"
            className="btn btn-text"
            disabled={busy}
            onClick={() => {
              if (window.confirm("Revenir à la version d’origine de ce cours ? Les modifications publiées et le brouillon seront perdus."))
                run(() => api.contentReset(data.id), "Version d’origine rétablie.");
            }}
          >
            Revenir à la version d’origine
          </button>
        )}
        {notice && <span className="notice notice-ok">{notice}</span>}
      </div>
    </div>
  );
}

function LessonEditor({
  lesson,
  agents,
  onChange,
}: {
  lesson: ContentLesson;
  agents: { id: string; name: string }[];
  onChange: (lesson: ContentLesson) => void;
}) {
  const set = <K extends keyof ContentLesson>(key: K, value: ContentLesson[K]) => onChange({ ...lesson, [key]: value });
  const setExercise = (index: number, exercise: ContentExercise) =>
    set("exercises", lesson.exercises.map((e, i) => (i === index ? exercise : e)));

  return (
    <div className="lesson-editor">
      <div className="field-row">
        <label className="field">
          Titre
          <input className="input" lang="en" value={lesson.title} onChange={(e) => set("title", e.target.value)} />
        </label>
        <label className="field">
          Identifiant · durée (min)
          <span className="inline-fields">
            <input className="input" value={lesson.id} onChange={(e) => set("id", slugify(e.target.value))} />
            <input className="input input-sm" type="number" min={1} max={240} value={lesson.minutes} onChange={(e) => set("minutes", Number(e.target.value))} />
          </span>
        </label>
      </div>
      <label className="field">
        Objectifs <small>(un par ligne)</small>
        <textarea className="textarea" rows={3} value={lines(lesson.objectives)} onChange={(e) => set("objectives", fromLines(e.target.value))} />
      </label>
      <label className="field">
        Explication
        <textarea className="textarea" rows={4} value={lesson.intro} onChange={(e) => set("intro", e.target.value)} />
      </label>
      <div className="field-row">
        <label className="field">
          Vocabulaire <small>(anglais | français | note, un par ligne)</small>
          <textarea
            className="textarea"
            rows={4}
            value={lesson.vocabulary.map((v) => [v.en, v.fr, v.note].filter((x, i) => i < 2 || x).join(" | ")).join("\n")}
            onChange={(e) =>
              set(
                "vocabulary",
                fromLines(e.target.value).map((line) => {
                  const [en = "", fr = "", note = ""] = line.split("|").map((p) => p.trim());
                  return { en, fr, note };
                })
              )
            }
          />
        </label>
        <label className="field">
          Formules utiles <small>(formule | usage, une par ligne)</small>
          <textarea
            className="textarea"
            rows={4}
            value={lesson.phrases.map((p) => [p.en, p.usage].filter(Boolean).join(" | ")).join("\n")}
            onChange={(e) =>
              set(
                "phrases",
                fromLines(e.target.value).map((line) => {
                  const [en = "", usage = ""] = line.split("|").map((p) => p.trim());
                  return { en, usage };
                })
              )
            }
          />
        </label>
      </div>
      <div className="field-row">
        <label className="field">
          Exemple · titre
          <input className="input" value={lesson.example.title} onChange={(e) => set("example", { ...lesson.example, title: e.target.value })} />
        </label>
        <label className="field">
          Pièges à éviter <small>(un par ligne)</small>
          <textarea className="textarea" rows={2} value={lines(lesson.pitfalls)} onChange={(e) => set("pitfalls", fromLines(e.target.value))} />
        </label>
      </div>
      <label className="field">
        Exemple · texte
        <textarea className="textarea" rows={3} lang="en" value={lesson.example.text} onChange={(e) => set("example", { ...lesson.example, text: e.target.value })} />
      </label>

      <h3>Exercices</h3>
      {lesson.exercises.map((exercise, index) => (
        <div key={index} className="exercise-editor">
          <div className="exercise-editor-head">
            <strong>Exercice {index + 1}</strong>
            <button
              type="button"
              className="btn btn-text btn-sm"
              disabled={lesson.exercises.length === 1}
              onClick={() => set("exercises", lesson.exercises.filter((_, i) => i !== index))}
            >
              <Icon name="x" className="icon icon-sm" /> Supprimer
            </button>
          </div>
          <label className="field">
            Consigne
            <input className="input" value={exercise.prompt} onChange={(e) => setExercise(index, { ...exercise, prompt: e.target.value })} />
          </label>
          <fieldset className="choice-editor">
            <legend className="small muted">Choix (cochez la bonne réponse)</legend>
            {exercise.choices.map((choice, ci) => (
              <div key={choice.id} className="choice-row">
                <input
                  type="radio"
                  name={`answer-${lesson.id}-${index}`}
                  checked={exercise.answer === choice.id}
                  onChange={() => setExercise(index, { ...exercise, answer: choice.id })}
                  aria-label={`Bonne réponse : choix ${choice.id.toUpperCase()}`}
                />
                <input
                  className="input"
                  lang="en"
                  value={choice.text}
                  onChange={(e) =>
                    setExercise(index, {
                      ...exercise,
                      choices: exercise.choices.map((c, j) => (j === ci ? { ...c, text: e.target.value } : c)),
                    })
                  }
                />
                <button
                  type="button"
                  className="btn btn-text btn-sm"
                  aria-label="Retirer ce choix"
                  disabled={exercise.choices.length <= 2}
                  onClick={() => {
                    const choices = exercise.choices.filter((_, j) => j !== ci);
                    setExercise(index, { ...exercise, choices, answer: choices.some((c) => c.id === exercise.answer) ? exercise.answer : choices[0].id });
                  }}
                >
                  <Icon name="x" className="icon icon-sm" />
                </button>
              </div>
            ))}
            {exercise.choices.length < 6 && (
              <button
                type="button"
                className="btn btn-text btn-sm"
                onClick={() => {
                  const used = new Set(exercise.choices.map((c) => c.id));
                  const id = "abcdef".split("").find((l) => !used.has(l)) ?? "f";
                  setExercise(index, { ...exercise, choices: [...exercise.choices, { id, text: "" }] });
                }}
              >
                <Icon name="plus" className="icon icon-sm" /> Ajouter un choix
              </button>
            )}
          </fieldset>
          <label className="field">
            Explication de la correction
            <input className="input" value={exercise.explanation} onChange={(e) => setExercise(index, { ...exercise, explanation: e.target.value })} />
          </label>
        </div>
      ))}
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        onClick={() => set("exercises", [...lesson.exercises, emptyExercise(lesson.id, lesson.exercises.length)])}
      >
        <Icon name="plus" className="icon icon-sm" /> Ajouter un exercice
      </button>

      <h3>Pratique avec l’IA</h3>
      <div className="field-row">
        <label className="field">
          Agent
          <select className="select" value={lesson.practice.agent} onChange={(e) => set("practice", { ...lesson.practice, agent: e.target.value })}>
            {agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Consigne envoyée à l’agent
          <input className="input" value={lesson.practice.prompt} onChange={(e) => set("practice", { ...lesson.practice, prompt: e.target.value })} />
        </label>
      </div>
    </div>
  );
}
