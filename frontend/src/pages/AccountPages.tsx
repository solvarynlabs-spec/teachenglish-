import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { AppShell } from "../components/AppShell";
import { SiteNav } from "../components/SiteNav";
import { api } from "../lib/api";
import { useApp } from "../state/AppContext";

export function PanelPage({ children, wide = false, shell = false }: { children: ReactNode; wide?: boolean; shell?: boolean }) {
  const panel = <section className={`panel glass rise${wide ? " panel-wide" : ""}`}>{children}</section>;
  if (shell) {
    return (
      <AppShell>
        <div className="panel-page in-shell">{panel}</div>
      </AppShell>
    );
  }
  return (
    <div className="page">
      <SiteNav />
      <main id="main" className="panel-page">
        {panel}
      </main>
    </div>
  );
}

/** Affiché à la place d'une page qui demande d'être connecté. */
export function SignInRequired({ title, text }: { title: string; text: string }) {
  const { setAccountOpen } = useApp();
  return (
    <>
      <h1>{title}</h1>
      <p className="muted">{text}</p>
      <div className="cta-row">
        <button type="button" className="btn btn-primary" onClick={() => setAccountOpen(true)}>
          Se connecter ou créer un compte
        </button>
      </div>
    </>
  );
}

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const { refreshUser } = useApp();
  const [state, setState] = useState<"pending" | "ok" | "error">("pending");
  const [error, setError] = useState("");
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return; // le jeton est à usage unique (StrictMode monte deux fois en dev)
    started.current = true;
    api.verifyEmail(token).then(
      () => {
        setState("ok");
        refreshUser();
      },
      (e: Error) => {
        setState("error");
        setError(e.message);
      }
    );
  }, [token, refreshUser]);

  return (
    <PanelPage>
      {state === "pending" && <h1>Vérification en cours…</h1>}
      {state === "ok" && (
        <>
          <h1>Adresse e-mail confirmée</h1>
          <p className="muted">Merci ! Votre compte est sécurisé.</p>
          <div className="cta-row">
            <Link to="/formation" className="btn btn-primary">
              Aller à l’espace de formation <Icon name="arrowRight" />
            </Link>
          </div>
        </>
      )}
      {state === "error" && (
        <>
          <h1>Lien non valide</h1>
          <p className="muted">{error} Vous pouvez demander un nouveau lien depuis « Mon compte ».</p>
        </>
      )}
    </PanelPage>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const { setAccountOpen } = useApp();
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const password = String(data.get("password"));
    if (password !== String(data.get("confirm"))) {
      setError("Les deux mots de passe ne correspondent pas.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.resetPassword(token, password);
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Réinitialisation impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <PanelPage>
      <h1>Nouveau mot de passe</h1>
      {done ? (
        <>
          <p className="muted">Votre mot de passe a été modifié. Pour votre sécurité, toutes vos sessions ont été fermées.</p>
          <div className="cta-row">
            <button type="button" className="btn btn-primary" onClick={() => setAccountOpen(true)}>
              Se connecter
            </button>
          </div>
        </>
      ) : (
        <form className="form" onSubmit={submit}>
          <label className="field">
            <span>
              Nouveau mot de passe <small>(8 caractères minimum)</small>
            </span>
            <input className="input" name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" />
          </label>
          <label className="field">
            Confirmer
            <input className="input" name="confirm" type="password" required minLength={8} maxLength={128} autoComplete="new-password" />
          </label>
          <button type="submit" className="btn btn-primary" disabled={busy || !token}>
            Enregistrer
          </button>
          <p className="form-error" role="alert">
            {token ? error : "Lien incomplet : ouvrez le lien reçu par e-mail."}
          </p>
        </form>
      )}
    </PanelPage>
  );
}
