import { useCallback, useEffect, useState } from "react";
import { formatDate } from "../components/AccountDialog";
import { Icon } from "../components/Icon";
import { api } from "../lib/api";
import { useApp } from "../state/AppContext";
import type { AdminOrganization, AdminUser, Plan } from "../types";
import { PanelLoading, PanelPage, SignInRequired } from "./AccountPages";

type Stats = Awaited<ReturnType<typeof api.adminStats>>;

function errorText(e: unknown) {
  return e instanceof Error ? e.message : "Action impossible.";
}

export function AdminPage() {
  const { user, ready } = useApp();
  const [tab, setTab] = useState<"users" | "orgs">("users");
  const [stats, setStats] = useState<Stats | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [orgs, setOrgs] = useState<AdminOrganization[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");

  const loadUsers = useCallback((q: string) => api.adminUsers(q).then(setUsers, (e) => setError(errorText(e))), []);
  const loadOrgs = useCallback(() => api.adminOrganizations().then(setOrgs, (e) => setError(errorText(e))), []);

  useEffect(() => {
    if (!user?.is_admin) return;
    api.adminStats().then(setStats, () => undefined);
    api.adminPlans().then(setPlans, () => undefined);
    loadOrgs();
  }, [user, loadOrgs]);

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
    } catch (e) {
      setError(errorText(e));
    }
  }

  if (!ready) return <PanelPage shell>
        <PanelLoading />
      </PanelPage>;
  if (!user)
    return (
      <PanelPage shell>
        <SignInRequired title="Administration" text="Connectez-vous avec un compte administrateur." />
      </PanelPage>
    );
  if (!user.is_admin)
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
      <p className="overline">Plateforme</p>
      <h1>Administration</h1>
      {stats && (
        <div className="progress-grid admin-stats">
          {(
            [
              [stats.users, "comptes"],
              [stats.verified_users, "e-mails confirmés"],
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

      <div className="tabs org-tabs" role="tablist">
        <button type="button" role="tab" className="tab" aria-selected={tab === "users"} onClick={() => setTab("users")}>
          Comptes
        </button>
        <button type="button" role="tab" className="tab" aria-selected={tab === "orgs"} onClick={() => setTab("orgs")}>
          Établissements
        </button>
      </div>
      <p className="form-error" role="alert">
        {error}
      </p>

      {tab === "users" ? (
        <>
          <label className="search admin-search">
            <Icon name="search" className="icon icon-sm" />
            <span className="sr-only">Rechercher un compte</span>
            <input className="input" type="search" placeholder="Rechercher par e-mail ou nom…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Compte</th>
                  <th>Plan</th>
                  <th>Établissement</th>
                  <th>Inscription</th>
                  <th>Admin</th>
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
                      <input
                        type="checkbox"
                        checked={u.is_admin}
                        aria-label={`Administrateur : ${u.email}`}
                        disabled={u.id === user.id}
                        onChange={(e) => act(() => api.adminUpdateUser(u.id, { is_admin: e.target.checked }), () => loadUsers(query))}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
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
