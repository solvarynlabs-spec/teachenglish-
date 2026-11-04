import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ChangePassword, MyData, UsageMeter, VerifyBanner, formatDate } from "../components/AccountDialog";
import { AppShell } from "../components/AppShell";
import { api } from "../lib/api";
import { initials } from "../lib/profile";
import { useApp } from "../state/AppContext";
import type { Usage } from "../types";
import { SignInRequired } from "./AccountPages";

export function SettingsPage() {
  const { user, ready, profile, catalog, updateProfile, refreshUser, forgetLocalSession } = useApp();
  const navigate = useNavigate();
  const [usage, setUsage] = useState<Usage | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (user) api.usage().then(setUsage, () => undefined);
  }, [user]);

  if (!ready) return <AppShell>Chargement…</AppShell>;
  if (!user) {
    return (
      <AppShell>
        <section className="panel-card">
          <SignInRequired title="Mon profil et paramètres" text="Connectez-vous pour gérer votre profil, votre mot de passe et vos données." />
        </section>
      </AppShell>
    );
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    updateProfile({
      name: String(data.get("name") || "").trim() || user!.display_name,
      audience: String(data.get("audience")),
      domain: String(data.get("domain")),
    });
    setSaved(true);
    window.setTimeout(refreshUser, 400); // le nom d'usage est enregistré côté serveur
  }

  const name = user.display_name || user.email;

  return (
    <AppShell>
      <section className="photo-banner page-hero settings-hero">
        <img src="/static/img/campus/usthb.jpg" alt="Campus de l’USTHB, à Bab Ezzouar" decoding="async" />
        <div className="photo-banner-copy">
          <span className="badge badge-accent">Paramètres</span>
          <h1>Mon profil</h1>
          <p>Gérez vos informations personnelles, votre abonnement, votre sécurité et vos données.</p>
        </div>
        <span className="photo-credit">Photo : K1saïd2005 · CC BY-SA 3.0</span>
      </section>
      <div className="settings-grid">
        <section className="panel-card settings-identity">
          <span className="avatar-initials avatar-xl" aria-hidden="true">
            {initials(name)}
          </span>
          <strong>{name}</strong>
          <span className="muted">{user.email}</span>
          <span className={`badge ${user.email_verified ? "badge-success" : "badge-warning"}`}>
            {user.email_verified ? "E-mail confirmé" : "E-mail à confirmer"}
          </span>
          <small className="muted">Membre depuis le {formatDate(user.created_at)}</small>
        </section>

        <section className="panel-card">
          <div className="panel-card-head">
            <h2>Informations personnelles</h2>
          </div>
          <form className="form" onSubmit={saveProfile} key={`${profile?.domain}-${profile?.audience}-${catalog.domains.length}`}>
            <label className="field">
              Nom d’usage
              <input className="input" name="name" maxLength={80} defaultValue={user.display_name} onChange={() => setSaved(false)} />
            </label>
            <div className="field-row">
              <label className="field">
                Profil
                <select className="select" name="audience" defaultValue={profile?.audience ?? "professeur"} onChange={() => setSaved(false)}>
                  {catalog.audiences.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                Discipline
                <select className="select" name="domain" defaultValue={profile?.domain ?? "pedagogie"} onChange={() => setSaved(false)}>
                  {catalog.domains.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="cta-row">
              <button type="submit" className="btn btn-primary">
                Enregistrer
              </button>
              {saved && <span className="muted">Profil enregistré.</span>}
            </div>
          </form>
        </section>

        <section className="panel-card">
          <div className="panel-card-head">
            <h2>Abonnement</h2>
          </div>
          {usage ? <UsageMeter usage={usage} /> : <p className="muted">Chargement…</p>}
          <p className="muted settings-note">
            Pour passer au plan Premium ou obtenir des licences pour votre université, utilisez le formulaire de contact de la
            page d’accueil.
          </p>
        </section>

        <section className="panel-card">
          <div className="panel-card-head">
            <h2>Sécurité et données</h2>
          </div>
          {!user.email_verified && <VerifyBanner />}
          <ChangePassword defaultOpen />
          <MyData
            onDeleted={() => {
              forgetLocalSession();
              navigate("/");
            }}
          />
        </section>
      </div>
    </AppShell>
  );
}
