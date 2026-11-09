import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { locale } from "../i18n";
import { api } from "../lib/api";
import type { CourseSummary, OrgProgram, OrgReport } from "../types";
import { Icon } from "./Icon";

const message = (e: unknown) => (e instanceof Error ? e.message : "Action impossible.");

function formatDue(value: string | null) {
  return value ? new Date(`${value}T00:00:00`).toLocaleDateString(locale(), { day: "numeric", month: "long", year: "numeric" }) : null;
}

/** Coordinator view (SRS §3.5): aggregated statistics, programmes, report export and e-mail enrolment. */
export function CoordinationPanel() {
  const [report, setReport] = useState<OrgReport | null>(null);
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [editing, setEditing] = useState<OrgProgram | "new" | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => api.orgReport().then(setReport, (e) => setError(message(e))), []);
  useEffect(() => {
    load();
    api.courses().then((r) => setCourses(r.courses), () => undefined);
  }, [load]);

  if (!report) return <p className="muted">{error || "Chargement…"}</p>;
  const maxLevel = report.level_distribution ? Math.max(1, ...Object.values(report.level_distribution)) : 1;

  return (
    <div className="coordination">
      <p className="muted small">
        Indicateurs agrégés de votre établissement. Les conversations, les textes et les réponses individuelles des membres ne
        sont jamais visibles.
      </p>
      <div className="progress-grid admin-stats">
        {(
          [
            [report.members, "membres"],
            [report.active_members, `actifs (${report.active_days} jours)`],
            [report.tested_members, "ont passé le test"],
            [report.lessons_completed, "leçons réussies"],
            [report.lessons_per_member, "leçons par membre"],
          ] as [number, string][]
        ).map(([value, label]) => (
          <div className="progress-stat" key={label}>
            <strong>{value}</strong>
            <span>{label}</span>
          </div>
        ))}
      </div>

      <div className="coord-grid">
        <section className="panel-card">
          <h3>Niveaux estimés</h3>
          {report.level_distribution ? (
            <ul className="level-bars">
              {Object.entries(report.level_distribution).map(([level, count]) => (
                <li key={level}>
                  <span>{level}</span>
                  <span className="band-bar">
                    <i style={{ width: `${(count / maxLevel) * 100}%` }} />
                  </span>
                  <strong>{count}</strong>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty-note">
              Répartition affichée à partir de {report.min_group} membres, pour ne pas identifier de personne.
            </p>
          )}
        </section>
        <section className="panel-card">
          <h3>Cours suivis</h3>
          {report.courses.length ? (
            <table className="table">
              <thead>
                <tr>
                  <th>Cours</th>
                  <th>Terminé</th>
                  <th>En cours</th>
                </tr>
              </thead>
              <tbody>
                {report.courses.map((c) => (
                  <tr key={c.id}>
                    <td>{c.title}</td>
                    <td>{c.completed}</td>
                    <td>{c.in_progress}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="empty-note">Aucun cours commencé pour l’instant.</p>
          )}
        </section>
      </div>

      <section className="panel-card">
        <div className="panel-card-head">
          <h3>Programmes de formation</h3>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditing("new")}>
            <Icon name="plus" className="icon icon-sm" /> Nouveau programme
          </button>
        </div>
        {editing && (
          <ProgramForm
            program={editing === "new" ? null : editing}
            courses={courses}
            onError={setError}
            onDone={() => {
              setEditing(null);
              load();
            }}
          />
        )}
        {report.programs.length ? (
          <ul className="program-list">
            {report.programs.map((p) => (
              <li key={p.id}>
                <div className="program-head">
                  <strong>{p.title}</strong>
                  {p.due_date && <span className="badge">Échéance : {formatDue(p.due_date)}</span>}
                </div>
                {p.description && <p className="muted small">{p.description}</p>}
                <p className="small">{p.courses.map((c) => c.title).join(" · ")}</p>
                <div className="program-bar" aria-label={`${p.completion_rate} % des membres ont terminé`}>
                  <span className="done" style={{ flex: p.members_completed }} />
                  <span className="doing" style={{ flex: p.members_in_progress }} />
                  <span className="todo" style={{ flex: p.members_not_started }} />
                </div>
                <p className="muted small">
                  {p.members_completed} terminé(s) · {p.members_in_progress} en cours · {p.members_not_started} non commencé(s) ·{" "}
                  <strong>{p.completion_rate} %</strong>
                </p>
                <div className="cta-row">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(p)}>
                    <Icon name="pen" className="icon icon-sm" /> Modifier
                  </button>
                  <button
                    type="button"
                    className="btn btn-text btn-sm"
                    onClick={async () => {
                      try {
                        await api.archiveProgram(p.id);
                        load();
                      } catch (e) {
                        setError(message(e));
                      }
                    }}
                  >
                    Archiver
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          !editing && <p className="empty-note">Créez un programme pour proposer un ensemble de cours à vos membres.</p>
        )}
      </section>

      <div className="coord-grid">
        <InviteByEmail onError={setError} />
        <section className="panel-card">
          <h3>Rapport de l’établissement</h3>
          <p className="muted small">Indicateurs agrégés au format CSV (ouvrable dans Excel). L’export est consigné dans le journal d’audit.</p>
          <a className="btn btn-ghost btn-sm" href="/api/org/report.csv" download>
            <Icon name="file" className="icon icon-sm" /> Télécharger le rapport (CSV)
          </a>
        </section>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function ProgramForm({
  program,
  courses,
  onError,
  onDone,
}: {
  program: OrgProgram | null;
  courses: CourseSummary[];
  onError: (m: string) => void;
  onDone: () => void;
}) {
  const [selected, setSelected] = useState<string[]>(program?.courses.map((c) => c.id) ?? []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const payload = {
      title: String(data.get("title")),
      description: String(data.get("description") || ""),
      course_ids: selected,
      due_date: String(data.get("due_date") || "") || null,
    };
    onError("");
    try {
      if (program) await api.updateProgram(program.id, payload);
      else await api.createProgram(payload);
      onDone();
    } catch (e) {
      onError(message(e));
    }
  }

  return (
    <form className="form program-form" onSubmit={submit}>
      <div className="field-row">
        <label className="field">
          Titre
          <input className="input" name="title" required minLength={3} maxLength={160} defaultValue={program?.title} placeholder="ex. Enseigner en anglais — 1er semestre" />
        </label>
        <label className="field">
          Échéance <small>(facultative)</small>
          <input className="input" type="date" name="due_date" defaultValue={program?.due_date ?? ""} />
        </label>
      </div>
      <label className="field">
        Description <small>(facultative)</small>
        <textarea className="textarea" name="description" rows={2} maxLength={600} defaultValue={program?.description} />
      </label>
      <fieldset className="field objective-set">
        <legend>Cours du programme</legend>
        <div className="objective-grid">
          {courses.map((c) => {
            const checked = selected.includes(c.id);
            return (
              <label key={c.id} className={`objective-chip${checked ? " is-checked" : ""}`}>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => setSelected((s) => (e.target.checked ? [...s, c.id] : s.filter((x) => x !== c.id)))}
                />
                <span>
                  {c.title} <small className="muted">· Module {c.category}</small>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <div className="cta-row">
        <button type="submit" className="btn btn-primary btn-sm" disabled={!selected.length}>
          {program ? "Enregistrer" : "Créer et prévenir les membres"}
        </button>
        <button type="button" className="btn btn-text btn-sm" onClick={onDone}>
          Annuler
        </button>
      </div>
    </form>
  );
}

function InviteByEmail({ onError }: { onError: (m: string) => void }) {
  const [result, setResult] = useState<{ sent: string[]; already_members: string[] } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const emails = String(data.get("emails") || "")
      .split(/[\s,;]+/)
      .map((e) => e.trim())
      .filter(Boolean);
    onError("");
    try {
      setResult(await api.inviteByEmail(emails, String(data.get("message") || "")));
      form.reset();
    } catch (e) {
      onError(message(e));
    }
  }

  return (
    <section className="panel-card">
      <h3>Inscrire des membres</h3>
      <form className="form" onSubmit={submit}>
        <label className="field">
          Adresses e-mail <small>(une par ligne, ou séparées par des virgules)</small>
          <textarea className="textarea" name="emails" rows={3} required placeholder={"prenom.nom@univ.dz\nautre@univ.dz"} />
        </label>
        <label className="field">
          Message <small>(facultatif)</small>
          <input className="input" name="message" maxLength={500} />
        </label>
        <button type="submit" className="btn btn-primary btn-sm">
          <Icon name="mail" className="icon icon-sm" /> Envoyer les invitations
        </button>
      </form>
      {result && (
        <p className="muted small">
          {result.sent.length} invitation(s) envoyée(s)
          {result.already_members.length > 0 && <> · déjà membres : {result.already_members.join(", ")}</>}
        </p>
      )}
    </section>
  );
}

/** The learner's institution programmes, on the dashboard. */
export function MyPrograms() {
  const [programs, setPrograms] = useState<OrgProgram[] | null>(null);
  useEffect(() => {
    api.orgPrograms().then((r) => setPrograms(r.programs), () => setPrograms([]));
  }, []);
  if (!programs?.length) return null;

  return (
    <section className="panel-card">
      <div className="panel-card-head">
        <h2>Programmes de mon établissement</h2>
      </div>
      <ul className="program-list">
        {programs.map((p) => {
          const progress = p.progress ?? { completed: 0, total: 0, done: false };
          const pct = progress.total ? Math.round((progress.completed / progress.total) * 100) : 0;
          return (
            <li key={p.id}>
              <div className="program-head">
                <strong>{p.title}</strong>
                {progress.done ? (
                  <span className="badge badge-success">Terminé</span>
                ) : (
                  p.due_date && <span className="badge">Échéance : {formatDue(p.due_date)}</span>
                )}
              </div>
              {p.description && <p className="muted small">{p.description}</p>}
              <div className="meter" aria-hidden="true">
                <span style={{ width: `${pct}%` }} />
              </div>
              <p className="muted small">
                {progress.completed} / {progress.total} leçons ·{" "}
                {p.courses.map((c, i) => (
                  <span key={c.id}>
                    {i > 0 && " · "}
                    <Link to={`/cours/${c.id}`}>{c.title}</Link>
                  </span>
                ))}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
