import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { resumeRoute } from "../lib/profile";
import { useApp } from "../state/AppContext";
import type { Progress } from "../types";
import { Icon } from "./Icon";

type Tab = "login" | "register";

function formatDate(value: string | null) {
  if (!value) return "—";
  // Les dates SQLite arrivent sans fuseau : elles sont en UTC.
  const iso = /[zZ]|[+-]\d\d:?\d\d$/.test(value) ? value : `${value}Z`;
  return new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
}

function ProgressPanel() {
  const { catalog } = useApp();
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.progress().then(setProgress, (e: Error) => setError(e.message));
  }, []);

  if (error) return <p className="muted">{error}</p>;
  if (!progress) return <p className="muted">Chargement…</p>;

  const latest = progress.latest_diagnostic;
  const agentName = (id: string) => catalog.agents.find((a) => a.id === id)?.name ?? id;
  const topAgents = Object.entries(progress.messages_by_agent)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);
  const stats: [string, string][] = [
    [String(progress.total_messages), "messages envoyés"],
    [String(progress.conversations), "conversations"],
    [String(progress.active_days), "jours actifs"],
    [latest ? `${latest.cefr} · ${latest.score} %` : "—", "dernier diagnostic"],
    [progress.best_score != null ? `${progress.best_score} %` : "—", "meilleur score"],
    [formatDate(progress.last_activity), "dernière activité"],
  ];

  return (
    <div className="progress-grid" aria-live="polite">
      {stats.map(([value, label]) => (
        <div className="progress-stat" key={label}>
          <strong>{value}</strong>
          <span>{label}</span>
        </div>
      ))}
      {topAgents.length > 0 && (
        <div className="progress-agents">
          <span>Modules les plus pratiqués</span>
          <ul>
            {topAgents.map(([id, count]) => (
              <li key={id}>
                {agentName(id)} <span>{count}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function AccountDialog() {
  const { accountOpen, setAccountOpen, user, signIn, signUp, signOut } = useApp();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("login");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (accountOpen && !dialog.open) {
      setError("");
      dialog.showModal();
    } else if (!accountOpen && dialog.open) {
      dialog.close();
    }
  }, [accountOpen]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const email = String(data.get("email") || "");
    const password = String(data.get("password") || "");
    setBusy(true);
    setError("");
    try {
      const profile =
        tab === "login" ? await signIn(email, password) : await signUp(email, password, String(data.get("display_name") || ""));
      form.reset();
      setAccountOpen(false);
      navigate(resumeRoute(profile));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur inattendue.");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    await signOut().catch(() => undefined);
    setAccountOpen(false);
    navigate("/");
  }

  return (
    <dialog
      ref={dialogRef}
      className="dialog"
      aria-labelledby="account-title"
      onClose={() => setAccountOpen(false)}
      onClick={(event) => {
        if (event.target === dialogRef.current) setAccountOpen(false); // clic sur le fond
      }}
    >
      <div className="dialog-body glass">
        <button type="button" className="icon-btn dialog-close" onClick={() => setAccountOpen(false)} aria-label="Fermer">
          <Icon name="x" />
        </button>

        {user ? (
          <div className="account-member">
            <h2 id="account-title">Mon compte</h2>
            <p className="muted">{user.display_name ? `${user.display_name} · ${user.email}` : user.email}</p>
            <h3 className="account-section-title">Progression</h3>
            {accountOpen && <ProgressPanel />}
            <div className="account-actions">
              <button type="button" className="btn btn-ghost" onClick={handleLogout}>
                <Icon name="logout" /> Se déconnecter
              </button>
            </div>
          </div>
        ) : (
          <div className="account-guest">
            <h2 id="account-title">Votre compte</h2>
            <p className="muted">Retrouvez votre profil, vos diagnostics et votre progression sur tous vos appareils.</p>
            <div className="tabs account-tabs" role="tablist">
              {(["login", "register"] as Tab[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  className="tab"
                  aria-selected={tab === id}
                  onClick={() => {
                    setTab(id);
                    setError("");
                  }}
                >
                  {id === "login" ? "Connexion" : "Créer un compte"}
                </button>
              ))}
            </div>

            <form className="form account-form" onSubmit={submit} key={tab}>
              {tab === "register" && (
                <label className="field">
                  Nom d’usage
                  <input className="input" name="display_name" maxLength={80} placeholder="ex. Dr. Benali" autoComplete="nickname" />
                </label>
              )}
              <label className="field">
                E-mail
                <input className="input" name="email" type="email" required maxLength={254} autoComplete="email" />
              </label>
              <label className="field">
                <span>
                  Mot de passe {tab === "register" && <small>(8 caractères minimum)</small>}
                </span>
                <input
                  className="input"
                  name="password"
                  type="password"
                  required
                  minLength={tab === "register" ? 8 : undefined}
                  maxLength={128}
                  autoComplete={tab === "login" ? "current-password" : "new-password"}
                />
              </label>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy && <span className="spinner" aria-hidden="true" />}
                {tab === "login" ? "Se connecter" : "Créer mon compte"}
              </button>
              {tab === "register" && (
                <p className="account-note">Votre profil invité actuel (discipline, diagnostic) sera rattaché au nouveau compte.</p>
              )}
            </form>
          </div>
        )}
        <p className="form-error" role="alert">
          {error}
        </p>
      </div>
    </dialog>
  );
}
