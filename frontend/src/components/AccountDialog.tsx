import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useApp } from "../state/AppContext";
import type { Progress, SignupRole, Usage } from "../types";
import { Icon, type IconName } from "./Icon";
import { locale } from "../i18n";

type Tab = "login" | "register" | "forgot";

export function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  // Les dates SQLite arrivent sans fuseau : elles sont en UTC.
  const iso = /[zZ]|[+-]\d\d:?\d\d$/.test(value) ? value : `${value}Z`;
  return new Date(iso).toLocaleDateString(locale(), { day: "numeric", month: "long", year: "numeric" });
}

export function UsageMeter({ usage }: { usage: Usage }) {
  const pct = Math.min(100, Math.round((usage.used / Math.max(1, usage.limit)) * 100));
  return (
    <div className="usage">
      <div className="usage-row">
        <span>
          Plan <strong>{usage.plan_label}</strong>
          {usage.source === "organization" && <span className="muted"> · via votre établissement</span>}
        </span>
        <span className="muted">
          {usage.used} / {usage.limit} messages aujourd’hui
        </span>
      </div>
      <div className={`meter${pct >= 90 ? " meter-warn" : ""}`} aria-hidden="true">
        <span style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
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

export function VerifyBanner() {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [message, setMessage] = useState("");
  async function resend() {
    setState("sending");
    try {
      await api.resendVerification();
      setState("sent");
      setMessage("E-mail envoyé. Pensez à vérifier vos courriers indésirables.");
    } catch (e) {
      setState("error");
      setMessage(e instanceof Error ? e.message : "Envoi impossible.");
    }
  }
  return (
    <div className="notice notice-warn">
      <p>
        <strong>Adresse e-mail non confirmée.</strong> Ouvrez le lien reçu par e-mail pour sécuriser votre compte (il
        permet aussi de récupérer votre mot de passe).
      </p>
      {state !== "sent" && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={resend} disabled={state === "sending"}>
          Renvoyer le lien
        </button>
      )}
      {message && <p className={state === "error" ? "form-error" : "muted"}>{message}</p>}
    </div>
  );
}

export function ChangePassword({ defaultOpen = false }: { defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setMessage(null);
    try {
      await api.changePassword(String(data.get("current")), String(data.get("next")));
      form.reset();
      setMessage({ ok: true, text: "Mot de passe modifié. Vos autres appareils ont été déconnectés." });
    } catch (e) {
      setMessage({ ok: false, text: e instanceof Error ? e.message : "Modification impossible." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="account-details" open={open} onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary>Changer de mot de passe</summary>
      <form className="form" onSubmit={submit}>
        <label className="field">
          Mot de passe actuel
          <input className="input" name="current" type="password" required autoComplete="current-password" />
        </label>
        <label className="field">
          <span>
            Nouveau mot de passe <small>(8 caractères minimum)</small>
          </span>
          <input className="input" name="next" type="password" required minLength={8} maxLength={128} autoComplete="new-password" />
        </label>
        <button type="submit" className="btn btn-ghost" disabled={busy}>
          Enregistrer
        </button>
        {message && <p className={message.ok ? "muted" : "form-error"}>{message.text}</p>}
      </form>
    </details>
  );
}

/** Droits d'accès, de portabilité et d'effacement (RGPD / loi n° 18-07). */
export function MyData({ onDeleted }: { onDeleted: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function remove(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.deleteAccount(String(new FormData(event.currentTarget).get("password")));
      onDeleted();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Suppression impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="account-details">
      <summary>Mes données personnelles</summary>
      <div className="form">
        <p className="muted">
          Téléchargez une copie de tout ce que nous conservons sur vous, ou supprimez définitivement votre compte.{" "}
          <Link to="/confidentialite">Politique de confidentialité</Link>
        </p>
        <a className="btn btn-ghost btn-sm" href="/api/me/export" download>
          Télécharger mes données (JSON)
        </a>
        {!confirming ? (
          <button type="button" className="btn btn-text btn-sm danger-link" onClick={() => setConfirming(true)}>
            Supprimer mon compte…
          </button>
        ) : (
          <form className="form notice notice-danger" onSubmit={remove}>
            <p>
              <strong>Suppression définitive.</strong> Profil, diagnostics, conversations et progression seront effacés.
              Cette action est irréversible.
            </p>
            <label className="field">
              Confirmez avec votre mot de passe
              <input className="input" name="password" type="password" required autoComplete="current-password" />
            </label>
            <div className="cta-row">
              <button type="submit" className="btn btn-danger btn-sm" disabled={busy}>
                Supprimer définitivement
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirming(false)}>
                Annuler
              </button>
            </div>
            {error && <p className="form-error">{error}</p>}
          </form>
        )}
      </div>
    </details>
  );
}

function MemberPanel() {
  const { user, signOut, setAccountOpen, forgetLocalSession } = useApp();
  const navigate = useNavigate();
  const [usage, setUsage] = useState<Usage | null>(null);
  const [orgName, setOrgName] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    api.usage().then(setUsage, () => setUsage(null));
    api.org().then((org) => setOrgName(org?.name ?? null), () => setOrgName(null));
  }, []);

  if (!user) return null;

  async function handleLogout() {
    await signOut().catch(() => undefined);
    setAccountOpen(false);
    navigate("/");
  }

  return (
    <div className="account-member">
      <h2 id="account-title">Mon compte</h2>
      <p className="muted">{user.display_name ? `${user.display_name} · ${user.email}` : user.email}</p>
      {!user.email_verified && <VerifyBanner />}
      {usage && <UsageMeter usage={usage} />}

      <div className="account-links">
        <Link to="/mon-universite" className="btn btn-ghost btn-sm" onClick={() => setAccountOpen(false)}>
          {orgName ? `Établissement : ${orgName}` : "Créer ou rejoindre un établissement"}
        </Link>
        {(user.is_admin || user.role === "instructor") && (
          <Link to="/admin" className="btn btn-ghost btn-sm" onClick={() => setAccountOpen(false)}>
            Administration
          </Link>
        )}
      </div>

      <h3 className="account-section-title">Progression</h3>
      <ProgressPanel />
      <ChangePassword />
      <MyData
        onDeleted={() => {
          forgetLocalSession();
          setAccountOpen(false);
          navigate("/");
        }}
      />
      <div className="account-actions">
        <button type="button" className="btn btn-ghost" onClick={handleLogout}>
          <Icon name="logout" /> Se déconnecter
        </button>
      </div>
    </div>
  );
}

const STAY_ON = ["/rejoindre/", "/admin", "/formation", "/tableau-de-bord", "/mon-universite", "/parametres", "/outils-ia", "/bibliotheque", "/test-de-niveau"];

/** Logo « G » de Google (couleurs officielles), pour le bouton de connexion. */
function GoogleLogo() {
  return (
    <svg className="google-logo" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.2l7.9 6.2C12.5 13.6 17.8 9.5 24 9.5Z" />
      <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.2Z" />
      <path fill="#FBBC05" d="M10.6 28.6A14.6 14.6 0 0 1 9.5 24c0-1.6.3-3.2.8-4.6l-7.9-6.2A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l8-6.2Z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.2 0-11.5-4.1-13.4-9.8l-8 6.2C6.6 42.6 14.6 48 24 48Z" />
    </svg>
  );
}

/** « Continuer avec Google » : affiché seulement si la connexion Google est configurée sur le serveur. */
/** Rôle choisi avant de se connecter avec Google ou par e-mail. */
const SIGNUP_ROLES: { id: SignupRole; label: string; text: string; icon: IconName }[] = [
  { id: "etudiant", label: "Étudiant", text: "Cours, test de niveau, outils IA", icon: "grad" },
  { id: "professeur", label: "Professeur", text: "En plus : cours en ligne ouverts à tous", icon: "presentation" },
  { id: "administrateur", label: "Administrateur", text: "Validé par un administrateur", icon: "shield" },
];

function RolePicker({ value, onChange }: { value: SignupRole; onChange: (role: SignupRole) => void }) {
  return (
    <fieldset className="role-picker">
      <legend>Vous êtes…</legend>
      <div>
        {SIGNUP_ROLES.map((r) => (
          <button key={r.id} type="button" aria-pressed={value === r.id} onClick={() => onChange(r.id)}>
            <span className="role-picker-icon">
              <Icon name={r.icon} />
            </span>
            <strong>{r.label}</strong>
            <small>{r.text}</small>
          </button>
        ))}
      </div>
      {value === "administrateur" && (
        <p className="account-note">
          Votre compte est créé tout de suite ; les droits d’administration sont activés quand un administrateur de la
          plateforme accepte votre demande.
        </p>
      )}
    </fieldset>
  );
}

function GoogleButton({ register, role }: { register: boolean; role: SignupRole }) {
  const location = useLocation();
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    api.authProviders().then((p) => setEnabled(p.google), () => setEnabled(false));
  }, []);
  if (!enabled) return null;
  const stay = STAY_ON.some((prefix) => location.pathname.startsWith(prefix));
  const next = stay ? location.pathname + location.search : "/tableau-de-bord";
  return (
    <div className="google-signin">
      <a className="btn google-btn" href={`/api/auth/google/start?next=${encodeURIComponent(next)}&role=${role}`}>
        <GoogleLogo /> Continuer avec Google
      </a>
      {register && (
        <p className="account-note">
          En continuant avec Google, vous acceptez les{" "}
          <Link to="/conditions" target="_blank" rel="noopener">
            conditions d’utilisation
          </Link>{" "}
          et la{" "}
          <Link to="/confidentialite" target="_blank" rel="noopener">
            politique de confidentialité
          </Link>
          .
        </p>
      )}
      <p className="google-or">
        <span>ou avec votre e-mail</span>
      </p>
    </div>
  );
}

const GOOGLE_ERRORS: Record<string, string> = {
  erreur: "La connexion avec Google a échoué. Réessayez ou utilisez votre e-mail.",
  annule: "Connexion avec Google annulée.",
  suspendu: "Ce compte est suspendu. Contactez l’administration de la plateforme.",
};

function GuestPanel({ onError }: { onError: (message: string) => void }) {
  const { signIn, signUp, setAccountOpen, accountTab } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [tab, setTab] = useState<Tab>(accountTab);
  const [role, setRole] = useState<SignupRole>("etudiant");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  function switchTab(next: Tab) {
    setTab(next);
    setNotice("");
    onError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const email = String(data.get("email") || "");
    const password = String(data.get("password") || "");
    setBusy(true);
    onError("");
    try {
      if (tab === "forgot") {
        const res = await api.forgotPassword(email);
        setNotice(res.detail);
        return;
      }
      if (tab === "login") await signIn(email, password);
      else await signUp(email, password, String(data.get("display_name") || ""), role);
      form.reset();
      setAccountOpen(false);
      // Sur une page de l'application (invitation, université, admin…), on y reste ; sinon, tableau de bord.
      if (!STAY_ON.some((prefix) => location.pathname.startsWith(prefix))) navigate("/tableau-de-bord");
    } catch (e) {
      onError(e instanceof Error ? e.message : "Erreur inattendue.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="account-guest">
      <h2 id="account-title">{tab === "forgot" ? "Mot de passe oublié" : "Votre compte"}</h2>
      <p className="muted">
        {tab === "forgot"
          ? "Indiquez votre adresse : vous recevrez un lien pour choisir un nouveau mot de passe."
          : "Retrouvez votre profil, vos diagnostics et votre progression sur tous vos appareils."}
      </p>
      {tab !== "forgot" && (
        <div className="tabs account-tabs" role="tablist">
          {(["login", "register"] as Tab[]).map((id) => (
            <button key={id} type="button" role="tab" className="tab" aria-selected={tab === id} onClick={() => switchTab(id)}>
              {id === "login" ? "Connexion" : "Créer un compte"}
            </button>
          ))}
        </div>
      )}

      {tab === "register" && <RolePicker value={role} onChange={setRole} />}
      {tab !== "forgot" && <GoogleButton register={tab === "register"} role={role} />}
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
        {tab !== "forgot" && (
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
        )}
        {tab === "register" && (
          <label className="check-row terms-check">
            <input type="checkbox" name="accept_terms" required />
            <span>
              J’accepte les{" "}
              <Link to="/conditions" target="_blank" rel="noopener">
                conditions d’utilisation
              </Link>{" "}
              et la{" "}
              <Link to="/confidentialite" target="_blank" rel="noopener">
                politique de confidentialité
              </Link>
              .
            </span>
          </label>
        )}
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy && <span className="spinner" aria-hidden="true" />}
          {tab === "login" ? "Se connecter" : tab === "register" ? "Créer mon compte" : "Envoyer le lien"}
        </button>
        {notice && <p className="notice notice-ok">{notice}</p>}
        {tab === "login" && (
          <button type="button" className="btn btn-text btn-sm forgot-link" onClick={() => switchTab("forgot")}>
            Mot de passe oublié ?
          </button>
        )}
        {tab === "forgot" && (
          <button type="button" className="btn btn-text btn-sm forgot-link" onClick={() => switchTab("login")}>
            <Icon name="arrowLeft" /> Retour à la connexion
          </button>
        )}
        {tab === "register" && (
          <p className="account-note">
            Votre profil invité actuel (discipline, diagnostic) sera rattaché au nouveau compte. Un e-mail de confirmation
            vous sera envoyé.
          </p>
        )}
      </form>
    </div>
  );
}

export function AccountDialog() {
  const { accountOpen, setAccountOpen, user } = useApp();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const pendingError = useRef("");

  // Retour d'une connexion Google refusée : « /?google=erreur » → message dans la fenêtre de connexion.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reason = params.get("google");
    if (!reason) return;
    params.delete("google");
    const query = params.toString();
    window.history.replaceState(null, "", window.location.pathname + (query ? `?${query}` : ""));
    pendingError.current = GOOGLE_ERRORS[reason] ?? GOOGLE_ERRORS.erreur;
    setAccountOpen(true);
  }, [setAccountOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (accountOpen && !dialog.open) {
      setError(pendingError.current);
      pendingError.current = "";
      dialog.showModal();
    } else if (!accountOpen && dialog.open) {
      dialog.close();
    }
  }, [accountOpen]);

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
        {accountOpen && (user ? <MemberPanel /> : <GuestPanel onError={setError} />)}
        <p className="form-error" role="alert">
          {error}
        </p>
      </div>
    </dialog>
  );
}
