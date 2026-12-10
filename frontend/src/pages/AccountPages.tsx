import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { AppShell } from "../components/AppShell";
import { SiteNav } from "../components/SiteNav";
import { api } from "../lib/api";
import { useApp } from "../state/AppContext";
import { getLang, tr } from "../i18n";
import type { InvitationPreview } from "../types";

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

const INVITATION_STATUS: Record<string, string> = {
  invalid: "Ce lien d’invitation n’est pas valide.",
  revoked: "Cette invitation a été révoquée par l’établissement.",
  expired: "Cette invitation a expiré. Demandez un nouveau lien à votre établissement.",
  used_up: "Cette invitation a déjà été utilisée le nombre maximal de fois.",
};

export function JoinPage() {
  const { token = "" } = useParams();
  const { user, ready } = useApp();
  const navigate = useNavigate();
  const [preview, setPreview] = useState<InvitationPreview | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.invitation(token).then(setPreview, () => setPreview({ status: "invalid" }));
  }, [token, user]);

  async function join() {
    setBusy(true);
    setError("");
    try {
      await api.acceptInvitation(token);
      navigate("/mon-universite");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impossible de rejoindre l’établissement.");
    } finally {
      setBusy(false);
    }
  }

  if (!preview || !ready) return <PanelPage>Chargement…</PanelPage>;

  return (
    <PanelPage>
      <p className="eyebrow">Invitation</p>
      {preview.status !== "valid" ? (
        <>
          <h1>Invitation indisponible</h1>
          <p className="muted">{INVITATION_STATUS[preview.status]}</p>
        </>
      ) : preview.already_member ? (
        <>
          <h1>Vous êtes déjà membre</h1>
          <p className="muted">Vous faites déjà partie de « {preview.organization} ».</p>
          <div className="cta-row">
            <Link to="/mon-universite" className="btn btn-primary">
              Voir l’établissement
            </Link>
          </div>
        </>
      ) : !user ? (
        <SignInRequired
          title={`Rejoindre « ${preview.organization} »`}
          text="Connectez-vous ou créez un compte gratuit, puis revenez sur ce lien pour rejoindre l’établissement."
        />
      ) : (
        <>
          <h1>Rejoindre « {preview.organization} »</h1>
          <p className="muted">
            Vous rejoindrez cet établissement en tant que {preview.role === "admin" ? "administrateur" : "membre"} : son
            glossaire et son plan s’appliqueront à votre compte, et ses administrateurs verront votre progression.
          </p>
          <div className="cta-row">
            <button type="button" className="btn btn-primary" onClick={join} disabled={busy}>
              Rejoindre l’établissement
            </button>
          </div>
          <p className="form-error" role="alert">
            {error}
          </p>
        </>
      )}
    </PanelPage>
  );
}

/* Retour de la page de paiement SofizPay : le serveur vérifie la commande auprès de SofizPay avant d'activer l'offre. */
export function PaymentReturnPage() {
  const [params] = useSearchParams();
  const token = params.get("ref") ?? "";
  const { user, ready, refreshUser } = useApp();
  const [result, setResult] = useState<Awaited<ReturnType<typeof api.paymentStatus>> | null>(null);
  const [error, setError] = useState("");
  const tries = useRef(0);

  useEffect(() => {
    if (!ready || !user || !token) return;
    let timer: number | undefined;
    const check = () => {
      tries.current += 1;
      api.paymentStatus(token).then(
        (res) => {
          setResult(res);
          if (res.status === "paid") refreshUser();
          else if (tries.current < 6) timer = window.setTimeout(check, 4000); // la banque peut confirmer quelques secondes après
        },
        (e: Error) => setError(e.message)
      );
    };
    check();
    return () => window.clearTimeout(timer);
  }, [ready, user, token, refreshUser]);

  const paid = result?.status === "paid";
  const waiting = !error && (!result || (!paid && tries.current < 6));
  return (
    <PanelPage>
      {ready && !user && (
        <>
          <h1>Connectez-vous</h1>
          <p className="muted">Connectez-vous avec le compte utilisé pour le paiement afin de voir sa confirmation.</p>
        </>
      )}
      {user && waiting && <h1>Vérification du paiement…</h1>}
      {user && paid && result && (
        <>
          <h1>Paiement confirmé</h1>
          <p className="muted">
            Merci ! {result.label} — {result.amount.toLocaleString("fr-FR")} DZD.
            {result.kind === "premium" && result.plan_expires_at
              ? ` ${tr("Votre formule Premium est active jusqu’au")} ${new Date(result.plan_expires_at).toLocaleDateString(getLang() === "en" ? "en-GB" : "fr-FR")}.`
              : ` ${tr("Nous vous contactons par e-mail pour fixer la date de votre séance.")}`}
          </p>
          <div className="cta-row">
            <Link to="/formation" className="btn btn-primary">
              Aller à l’espace de formation <Icon name="arrowRight" />
            </Link>
          </div>
        </>
      )}
      {user && !waiting && !paid && (
        <>
          <h1>Paiement non confirmé</h1>
          <p className="muted">
            {error || "Le paiement n’a pas été accepté ou a été annulé. Aucun montant n’a été validé. Vous pouvez réessayer depuis la page Tarifs."}
          </p>
          <div className="cta-row">
            <Link to="/#tarifs" className="btn btn-primary">
              Retour aux tarifs
            </Link>
          </div>
        </>
      )}
    </PanelPage>
  );
}
