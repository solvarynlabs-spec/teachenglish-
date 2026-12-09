import { useCallback, useEffect, useState } from "react";
import { formatDate } from "../components/AccountDialog";
import { Icon } from "../components/Icon";
import { locale, tr } from "../i18n";
import { api } from "../lib/api";
import { useApp } from "../state/AppContext";
import type { AdminOrganization, AdminUser, AuditEntry, Plan, Role } from "../types";
import { ROLE_LABEL } from "./Settings";
import { ContentAdmin } from "../components/admin/ContentAdmin";
import { AIAdmin, DisciplinesAdmin, OperationsAdmin, ReportsAdmin } from "../components/admin/PlatformAdmin";
import { PanelPage, SignInRequired } from "./AccountPages";

type Stats = Awaited<ReturnType<typeof api.adminStats>>;

const ACTION_LABEL: Record<string, string> = {
  "user.role": "Rôle modifié",
  "user.status": "Statut modifié",
  "user.plan": "Plan modifié",
  "organization.plan": "Plan d’établissement modifié",
  "organization.seats": "Places modifiées",
  "user.limit": "Quota propre modifié",
  "limits.update": "Limites d’usage modifiées",
  "content.create": "Cours créé",
  "content.publish": "Cours validé et publié",
  "content.archive": "Cours archivé",
  "content.unarchive": "Cours réactivé",
  "content.reset": "Cours réinitialisé",
  "discipline.create": "Discipline ajoutée",
  "discipline.update": "Discipline modifiée",
  "report.review": "Signalement traité",
  "export.users": "Export des comptes",
  "export.activity": "Export de l’activité",
  "announcement.send": "Annonce envoyée",
  "program.create": "Programme créé",
  "program.archive": "Programme archivé",
  "export.org_report": "Rapport d’établissement exporté",
  "org.invite_emails": "Invitations envoyées par e-mail",
};

const STATUS_LABEL: Record<string, string> = { active: "Actif", suspended: "Suspendu" };

function describe(value: unknown) {
  const text = String(value ?? "—");
  return ROLE_LABEL[text] ?? STATUS_LABEL[text] ?? text;
}

function errorText(e: unknown) {
  return e instanceof Error ? e.message : "Action impossible.";
}

export function AdminPage() {
  const { user, ready } = useApp();
  type Tab = "users" | "orgs" | "content" | "disciplines" | "ai" | "reports" | "operations" | "audit";
  const isAdmin = Boolean(user?.is_admin);
  const isEditor = isAdmin || user?.role === "instructor";
  const [tab, setTab] = useState<Tab>("users");
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [orgs, setOrgs] = useState<AdminOrganization[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");

  const loadUsers = useCallback((q: string) => api.adminUsers(q).then(setUsers, (e) => setError(errorText(e))), []);
  const loadAudit = useCallback(() => api.adminAudit().then(setAudit, (e) => setError(errorText(e))), []);
  const loadOrgs = useCallback(() => api.adminOrganizations().then(setOrgs, (e) => setError(errorText(e))), []);

  useEffect(() => {
    if (user && !user.is_admin && user.role === "instructor") setTab((t) => (t === "users" ? "content" : t));
  }, [user]);

  useEffect(() => {
    if (!user?.is_admin) return;
    api.adminStats().then(setStats, () => undefined);
    api.adminPlans().then(setPlans, () => undefined);
    loadOrgs();
  }, [user, loadOrgs]);

  useEffect(() => {
    if (user?.is_admin && tab === "audit") loadAudit();
  }, [user, tab, loadAudit]);

  useEffect(() => {
    if (!user?.is_admin) return;
    const timer = window.setTimeout(() => loadUsers(query), query ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [user, query, loadUsers]);

  async function act(action: () => Promise<unknown>, reload: () => unknown) {
    setError("");
    try {
      await action();
      await reload();
      api.adminStats().then(setStats, () => undefined);
    } catch (e) {
      setError(errorText(e));
    }
  }

  if (!ready) return <PanelPage shell>Chargement…</PanelPage>;
  if (!user)
    return (
      <PanelPage shell>
        <SignInRequired title="Administration" text="Connectez-vous avec un compte administrateur." />
      </PanelPage>
    );
  if (!isEditor)
    return (
      <PanelPage shell>
        <h1>Accès réservé</h1>
        <p className="muted">Cette page est réservée aux administrateurs de la plateforme.</p>
      </PanelPage>
    );

  const planOptions = plans.map((p) => (
    <option key={p.id} value={p.id}>
      {p.label} ({p.daily_messages} msg/jour)
    </option>
  ));

  return (
    <PanelPage wide shell>
      <p className="eyebrow">Plateforme</p>
      <h1>Administration</h1>
      {stats && isAdmin && (
        <div className="progress-grid admin-stats">
          {(
            [
              [stats.users, "comptes"],
              [stats.verified_users, "e-mails confirmés"],
              [stats.suspended_users, "comptes suspendus"],
              [stats.organizations, "établissements"],
              [stats.messages_today, "messages aujourd’hui"],
              [stats.messages_total, "messages au total"],
            ] as [number, string][]
          ).map(([value, label]) => (
            <div className="progress-stat" key={label}>
              <strong>{value}</strong>
              <span>{label}</span>
            </div>
          ))}
        </div>
      )}

      <div className="tabs org-tabs admin-tabs" role="tablist">
        {(
          [
            ["users", "Comptes", true],
            ["orgs", "Établissements", true],
            ["content", "Contenus", false],
            ["disciplines", "Disciplines", false],
            ["ai", "IA et quotas", true],
            ["reports", "Signalements", false],
            ["operations", "Annonces, erreurs et exports", true],
            ["audit", "Journal d’audit", true],
          ] as [Tab, string, boolean][]
        )
          .filter(([, , adminOnly]) => isAdmin || !adminOnly)
          .map(([id, label]) => (
            <button key={id} type="button" role="tab" className="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
      </div>
      <p className="form-error" role="alert">
        {error}
      </p>

      {tab === "content" ? (
        <ContentAdmin onError={setError} />
      ) : tab === "disciplines" ? (
        <DisciplinesAdmin onError={setError} canEdit={isAdmin} />
      ) : tab === "ai" ? (
        <AIAdmin onError={setError} plans={plans} />
      ) : tab === "reports" ? (
        <ReportsAdmin onError={setError} />
      ) : tab === "operations" ? (
        <OperationsAdmin onError={setError} />
      ) : tab === "users" ? (
        <>
          <label className="search admin-search">
            <Icon name="search" className="icon icon-sm" />
            <span className="sr-only">Rechercher un compte</span>
            <input className="input" type="search" placeholder="Rechercher par e-mail ou nom…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          {users.some((u) => u.requested_role) && (
            <section className="role-requests" aria-label="Demandes de rôle">
              <h2>
                <Icon name="shield" className="icon icon-sm" /> Demandes de rôle administrateur
              </h2>
              <ul>
                {users
                  .filter((u) => u.requested_role)
                  .map((u) => (
                    <li key={u.id}>
                      <span>
                        <strong>{u.display_name || u.email}</strong>
                        <small className="muted">{u.email}</small>
                      </span>
                      <span className="role-requests-actions">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => act(() => api.adminDecideRoleRequest(u.id, true), () => loadUsers(query))}
                        >
                          <Icon name="check" className="icon icon-sm" /> Accepter
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => act(() => api.adminDecideRoleRequest(u.id, false), () => loadUsers(query))}
                        >
                          <Icon name="x" className="icon icon-sm" /> Refuser
                        </button>
                      </span>
                    </li>
                  ))}
              </ul>
            </section>
          )}
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Compte</th>
                  <th>Plan</th>
                  <th>Établissement</th>
                  <th>Inscription</th>
                  <th>Rôle</th>
                  <th>Statut</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <strong>{u.display_name || u.email}</strong>
                      <small className="muted">
                        {u.email} {u.email_verified ? "" : "· non confirmé"}
                      </small>
                      {u.requested_role && <span className="badge badge-warning">Demande : administrateur</span>}
                    </td>
                    <td>
                      <select
                        className="select select-sm"
                        value={u.plan}
                        aria-label={`Plan de ${u.email}`}
                        onChange={(e) => act(() => api.adminUpdateUser(u.id, { plan: e.target.value }), () => loadUsers(query))}
                      >
                        {planOptions}
                      </select>
                    </td>
                    <td>{u.organization ?? "—"}</td>
                    <td>{formatDate(u.created_at)}</td>
                    <td>
                      <select
                        className="select select-sm"
                        value={u.role}
                        aria-label={`Rôle de ${u.email}`}
                        disabled={u.id === user.id}
                        onChange={(e) => act(() => api.adminUpdateUser(u.id, { role: e.target.value as Role }), () => loadUsers(query))}
                      >
                        {Object.entries(ROLE_LABEL).map(([id, label]) => (
                          <option key={id} value={id}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <span className={`badge ${u.status === "suspended" ? "badge-warning" : "badge-success"}`}>
                        {STATUS_LABEL[u.status] ?? u.status}
                      </span>
                      {u.id !== user.id && (
                        <button
                          type="button"
                          className="btn btn-text btn-sm"
                          onClick={() => {
                            const next = u.status === "suspended" ? "active" : "suspended";
                            if (next === "suspended" && !window.confirm(tr(`Suspendre le compte ${u.email} ? Il sera déconnecté de tous ses appareils.`)))
                              return;
                            act(() => api.adminUpdateUser(u.id, { status: next }), () => loadUsers(query));
                          }}
                        >
                          {u.status === "suspended" ? "Réactiver" : "Suspendre"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : tab === "audit" ? (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Action</th>
                <th>Par</th>
                <th>Concerne</th>
                <th>Changement</th>
              </tr>
            </thead>
            <tbody>
              {audit.map((entry) => (
                <tr key={entry.id}>
                  <td>{new Date(entry.created_at).toLocaleString(locale())}</td>
                  <td>{ACTION_LABEL[entry.action] ?? entry.action}</td>
                  <td>{entry.actor ?? "—"}</td>
                  <td>{entry.target ?? (entry.target_id != null ? `#${entry.target_id}` : "—")}</td>
                  <td>
                    {"before" in entry.details || "after" in entry.details ? (
                      <>
                        {describe(entry.details.before)} → {describe(entry.details.after)}
                      </>
                    ) : (
                      Object.entries(entry.details)
                        .map(([k, v]) => `${k} : ${typeof v === "object" ? JSON.stringify(v) : String(v)}`)
                        .join(" · ") || "—"
                    )}
                  </td>
                </tr>
              ))}
              {!audit.length && (
                <tr>
                  <td colSpan={5} className="muted">
                    Aucune action enregistrée.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Établissement</th>
                <th>Plan</th>
                <th>Places</th>
                <th>Administrateurs</th>
              </tr>
            </thead>
            <tbody>
              {orgs.map((o) => (
                <tr key={o.id}>
                  <td>
                    <strong>{o.name}</strong>
                    <small className="muted">créé le {formatDate(o.created_at)}</small>
                  </td>
                  <td>
                    <select
                      className="select select-sm"
                      value={o.plan}
                      aria-label={`Plan de ${o.name}`}
                      onChange={(e) => act(() => api.adminUpdateOrganization(o.id, { plan: e.target.value }), loadOrgs)}
                    >
                      {planOptions}
                    </select>
                  </td>
                  <td>
                    <span className="seats">
                      {o.members} /
                      <input
                        className="input input-sm"
                        type="number"
                        min={1}
                        max={10000}
                        defaultValue={o.seats}
                        aria-label={`Places de ${o.name}`}
                        onBlur={(e) => {
                          const seats = Number(e.target.value);
                          if (seats && seats !== o.seats) act(() => api.adminUpdateOrganization(o.id, { seats }), loadOrgs);
                        }}
                      />
                    </span>
                  </td>
                  <td>{o.admins.join(", ") || "—"}</td>
                </tr>
              ))}
              {!orgs.length && (
                <tr>
                  <td colSpan={4} className="muted">
                    Aucun établissement.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </PanelPage>
  );
}
