import { useCallback, useEffect, useState, type FormEvent } from "react";
import { locale } from "../../i18n";
import { api } from "../../lib/api";
import type { AIUsage, AdminDiscipline, AdminLimits, AdminReports, Plan, ServerError } from "../../types";
import { Icon } from "../Icon";

type ErrorFn = (message: string) => void;
const message = (e: unknown) => (e instanceof Error ? e.message : "Action impossible.");

/* ---------- Disciplines (SRS §4.6) ---------- */

export function DisciplinesAdmin({ onError, canEdit }: { onError: ErrorFn; canEdit: boolean }) {
  const [items, setItems] = useState<AdminDiscipline[]>([]);
  const load = useCallback(() => api.adminDisciplines().then(setItems, (e) => onError(message(e))), [onError]);
  useEffect(() => {
    load();
  }, [load]);

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    onError("");
    try {
      await api.adminCreateDiscipline(String(data.get("id")), String(data.get("label")), String(data.get("description") || ""));
      form.reset();
      load();
    } catch (e) {
      onError(message(e));
    }
  }

  return (
    <div className="admin-panel">
      {canEdit && (
        <form className="form admin-inline-form" onSubmit={add}>
          <input className="input" name="id" required maxLength={32} placeholder="Identifiant (ex. chimie)" />
          <input className="input" name="label" required maxLength={80} placeholder="Nom affiché (ex. Chimie)" />
          <input className="input" name="description" maxLength={300} placeholder="Description (facultative)" />
          <button type="submit" className="btn btn-primary btn-sm">
            <Icon name="plus" className="icon icon-sm" /> Ajouter
          </button>
        </form>
      )}
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Discipline</th>
              <th>Origine</th>
              <th>Statut</th>
            </tr>
          </thead>
          <tbody>
            {items.map((d) => (
              <tr key={d.id}>
                <td>
                  <strong>{d.label}</strong>
                  <small className="muted">
                    {d.id}
                    {d.description && <> · {d.description}</>}
                  </small>
                </td>
                <td>{d.builtin ? "Intégrée" : "Ajoutée"}</td>
                <td>
                  {d.builtin ? (
                    <span className="badge badge-success">Active</span>
                  ) : (
                    <label className="check-row">
                      <input
                        type="checkbox"
                        checked={d.active}
                        disabled={!canEdit}
                        onChange={(e) => api.adminUpdateDiscipline(d.id, { active: e.target.checked }).then(load, (err) => onError(message(err)))}
                      />
                      <span>{d.active ? "Active" : "Désactivée"}</span>
                    </label>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------- Limites et supervision de l'IA (SRS §5.5, §4.13) ---------- */

export function AIAdmin({ onError, plans }: { onError: ErrorFn; plans: Plan[] }) {
  const [limits, setLimits] = useState<AdminLimits | null>(null);
  const [usage, setUsage] = useState<AIUsage | null>(null);
  const [saved, setSaved] = useState(false);

  const load = useCallback(() => {
    api.adminLimits().then(setLimits, (e) => onError(message(e)));
    api.adminAIUsage(14).then(setUsage, (e) => onError(message(e)));
  }, [onError]);
  useEffect(() => {
    load();
  }, [load]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    onError("");
    setSaved(false);
    const corrections = String(data.get("corrections_daily") || "").trim();
    try {
      setLimits(
        await api.adminSaveLimits({
          plans: Object.fromEntries(plans.map((p) => [p.id, Number(data.get(`plan-${p.id}`))])),
          guest_daily: Number(data.get("guest_daily")),
          correction_max_chars: Number(data.get("correction_max_chars")),
          corrections_daily: corrections ? Number(corrections) : null,
          voice_max_seconds: Number(data.get("voice_max_seconds")),
        })
      );
      setSaved(true);
    } catch (e) {
      onError(message(e));
    }
  }

  async function setUserLimit(id: number, current: number | null) {
    const value = window.prompt("Quota quotidien propre à ce compte (vide = quota du plan) :", current == null ? "" : String(current));
    if (value === null) return;
    try {
      await api.adminUserLimit(id, value.trim() ? Number(value) : null);
      load();
    } catch (e) {
      onError(message(e));
    }
  }

  const max = usage ? Math.max(1, ...usage.days.map((d) => d.chat + d.corrections + d.gradings)) : 1;

  return (
    <div className="admin-panel admin-ai">
      {limits && (
        <form className="form panel-card" onSubmit={save} onChange={() => setSaved(false)}>
          <h3>Limites d’usage</h3>
          <div className="limits-grid">
            {plans.map((p) => (
              <label key={p.id} className="field">
                Requêtes IA par jour · {p.label}
                <input className="input" type="number" min={0} name={`plan-${p.id}`} defaultValue={limits.plans[p.id] ?? p.daily_messages} />
              </label>
            ))}
            <label className="field">
              Requêtes IA par jour · invités
              <input className="input" type="number" min={0} name="guest_daily" defaultValue={limits.guest_daily} />
            </label>
            <label className="field">
              Corrections de texte par jour <small>(vide = sans limite propre)</small>
              <input className="input" type="number" min={0} name="corrections_daily" defaultValue={limits.corrections_daily ?? ""} />
            </label>
            <label className="field">
              Longueur maximale d’un texte à corriger (caractères)
              <input className="input" type="number" min={200} max={20000} name="correction_max_chars" defaultValue={limits.correction_max_chars} />
            </label>
            <label className="field">
              Durée maximale d’une dictée vocale (secondes)
              <input className="input" type="number" min={10} max={1800} name="voice_max_seconds" defaultValue={limits.voice_max_seconds} />
            </label>
          </div>
          <p className="muted small">
            La reconnaissance et la synthèse vocales s’exécutent dans le navigateur : aucun audio n’est envoyé au serveur. Un
            quota propre peut aussi être fixé par compte (tableau ci-dessous).
          </p>
          <div className="cta-row">
            <button type="submit" className="btn btn-primary btn-sm">
              Enregistrer les limites
            </button>
            {saved && <span className="muted small">Limites enregistrées.</span>}
          </div>
        </form>
      )}

      {usage && (
        <section className="panel-card">
          <h3>Usage de l’IA · 14 derniers jours</h3>
          <p className="muted small">
            {usage.totals.chat} message(s) aux agents · {usage.totals.corrections} correction(s) de texte · {usage.totals.gradings} évaluation(s) du
            test
          </p>
          <div className="usage-chart" role="img" aria-label="Requêtes IA par jour">
            {usage.days.map((d) => {
              const total = d.chat + d.corrections + d.gradings;
              return (
                <span key={d.date} className="usage-col" title={`${d.date} : ${d.chat} message(s), ${d.corrections} correction(s), ${d.gradings} évaluation(s)`}>
                  <span className="usage-bar" style={{ height: `${(total / max) * 100}%` }} />
                  <small>{d.date.slice(8)}</small>
                </span>
              );
            })}
          </div>
          <h3>Comptes les plus actifs</h3>
          {usage.top_users.length ? (
            <table className="table">
              <thead>
                <tr>
                  <th>Compte</th>
                  <th>Requêtes</th>
                  <th>Quota propre</th>
                </tr>
              </thead>
              <tbody>
                {usage.top_users.map((u) => (
                  <tr key={u.id}>
                    <td>{u.email}</td>
                    <td>{u.requests}</td>
                    <td>
                      {u.daily_limit_override ?? "—"}{" "}
                      <button type="button" className="btn btn-text btn-sm" onClick={() => setUserLimit(u.id, u.daily_limit_override)}>
                        Modifier
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="empty-note">Aucune requête sur la période.</p>
          )}
        </section>
      )}
    </div>
  );
}

/* ---------- Signalements des réponses de l'IA (SRS §5.4) ---------- */

const REPORT_STATUS_LABEL: Record<string, string> = { open: "À traiter", resolved: "Traité", dismissed: "Rejeté" };
const SOURCE_LABEL: Record<string, string> = { chat: "Agent IA", correction: "Correction de texte", diagnostic: "Test de positionnement" };

export function ReportsAdmin({ onError }: { onError: ErrorFn }) {
  const [status, setStatus] = useState("open");
  const [data, setData] = useState<AdminReports | null>(null);
  const load = useCallback(() => api.adminReports(status).then(setData, (e) => onError(message(e))), [status, onError]);
  useEffect(() => {
    load();
  }, [load]);

  async function review(id: number, next: string) {
    const note = next === "open" ? "" : window.prompt("Note de traitement (facultative) :", "") ?? "";
    try {
      await api.adminReviewReport(id, next, note);
      load();
    } catch (e) {
      onError(message(e));
    }
  }

  return (
    <div className="admin-panel">
      <div className="tabs report-tabs" role="tablist">
        {(["open", "resolved", "dismissed"] as const).map((s) => (
          <button key={s} type="button" role="tab" className="tab" aria-selected={status === s} onClick={() => setStatus(s)}>
            {REPORT_STATUS_LABEL[s]} {data && <span className="badge">{data.counts[s]}</span>}
          </button>
        ))}
      </div>
      {data?.reports.length ? (
        <ul className="report-list">
          {data.reports.map((r) => (
            <li key={r.id} className="panel-card">
              <div className="report-head">
                <span className="badge badge-warning">{r.reason_label}</span>
                <span className="muted small">
                  {SOURCE_LABEL[r.source] ?? r.source}
                  {r.agent_id && <> · {r.agent_id}</>} · {new Date(r.created_at).toLocaleString(locale())} · {r.reporter ?? "invité"}
                </span>
              </div>
              <blockquote className="report-excerpt">{r.excerpt}</blockquote>
              {r.comment && <p>{r.comment}</p>}
              {r.resolution_note && <p className="muted small">Traitement : {r.resolution_note}</p>}
              <div className="cta-row">
                {r.status !== "resolved" && (
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => review(r.id, "resolved")}>
                    <Icon name="check" className="icon icon-sm" /> Marquer comme traité
                  </button>
                )}
                {r.status !== "dismissed" && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => review(r.id, "dismissed")}>
                    Rejeter
                  </button>
                )}
                {r.status !== "open" && (
                  <button type="button" className="btn btn-text btn-sm" onClick={() => review(r.id, "open")}>
                    Rouvrir
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty-note">Aucun signalement dans cette catégorie.</p>
      )}
    </div>
  );
}

/* ---------- Supervision des erreurs et exports (SRS §4.13) ---------- */

export function OperationsAdmin({ onError }: { onError: ErrorFn }) {
  const [errors, setErrors] = useState<{ total_since_start: number; recent: ServerError[] } | null>(null);
  useEffect(() => {
    api.adminErrors().then(setErrors, (e) => onError(message(e)));
  }, [onError]);

  const [sent, setSent] = useState<number | null>(null);

  async function announce(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setSent(null);
    try {
      const result = await api.sendAnnouncement({
        title: String(data.get("title")),
        body: String(data.get("body") || ""),
        link: String(data.get("link") || ""),
        role: String(data.get("role") || "") || undefined,
      });
      setSent(result.sent);
      form.reset();
    } catch (e) {
      onError(message(e));
    }
  }

  return (
    <div className="admin-panel">
      <section className="panel-card">
        <h3>Annonce aux utilisateurs</h3>
        <form className="form" onSubmit={announce}>
          <label className="field">
            Titre
            <input className="input" name="title" required minLength={3} maxLength={160} placeholder="ex. Maintenance samedi de 8 h à 10 h" />
          </label>
          <label className="field">
            Message <small>(facultatif)</small>
            <textarea className="textarea" name="body" rows={2} maxLength={500} />
          </label>
          <div className="field-row">
            <label className="field">
              Lien vers une page <small>(facultatif, ex. /cours)</small>
              <input className="input" name="link" maxLength={200} pattern="/.*" placeholder="/cours" />
            </label>
            <label className="field">
              Destinataires
              <select className="select" name="role" defaultValue="">
                <option value="">Tous les comptes actifs</option>
                <option value="learner">Apprenants</option>
                <option value="instructor">Formateurs</option>
                <option value="coordinator">Coordinateurs</option>
              </select>
            </label>
          </div>
          <div className="cta-row">
            <button type="submit" className="btn btn-primary btn-sm">
              <Icon name="bell" className="icon icon-sm" /> Envoyer l’annonce
            </button>
            {sent !== null && <span className="muted small">Annonce envoyée à {sent} compte(s).</span>}
          </div>
        </form>
      </section>
      <section className="panel-card">
        <h3>Exports autorisés</h3>
        <p className="muted small">Chaque export est consigné dans le journal d’audit. Les fichiers ne contiennent ni conversations ni textes.</p>
        <div className="cta-row">
          <a className="btn btn-ghost btn-sm" href="/api/admin/export/users.csv" download>
            <Icon name="file" className="icon icon-sm" /> Comptes et progression (CSV)
          </a>
          <a className="btn btn-ghost btn-sm" href="/api/admin/export/activity.csv" download>
            <Icon name="chart" className="icon icon-sm" /> Activité sur 90 jours (CSV)
          </a>
        </div>
      </section>
      <section className="panel-card">
        <h3>Erreurs serveur récentes</h3>
        {errors && (
          <p className="muted small">{errors.total_since_start} erreur(s) depuis le dernier démarrage du serveur.</p>
        )}
        {errors?.recent.length ? (
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Requête</th>
                <th>Statut</th>
                <th>Identifiant</th>
              </tr>
            </thead>
            <tbody>
              {errors.recent.map((e, i) => (
                <tr key={`${e.request_id}-${i}`}>
                  <td>{new Date(e.at).toLocaleString(locale())}</td>
                  <td>
                    {e.method} {e.path}
                    {e.error && <small className="muted">{e.error}</small>}
                  </td>
                  <td>{e.status}</td>
                  <td>
                    <code>{e.request_id}</code>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="empty-note">Aucune erreur serveur enregistrée.</p>
        )}
      </section>
    </div>
  );
}
