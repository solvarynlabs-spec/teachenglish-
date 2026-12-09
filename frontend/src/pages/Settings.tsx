import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChangePassword, MyData, UsageMeter, VerifyBanner, formatDate } from "../components/AccountDialog";
import { AcademicProfileFields, readAcademicFields } from "../components/AcademicProfileFields";
import { AppShell } from "../components/AppShell";
import { Icon } from "../components/Icon";
import { NotificationPreferences } from "../components/NotificationBell";
import { api } from "../lib/api";
import { initials } from "../lib/profile";
import { useApp } from "../state/AppContext";
import type { Usage } from "../types";
import { SignInRequired } from "./AccountPages";

export const ROLE_LABEL: Record<string, string> = {
  learner: "Apprenant·e",
  instructor: "Formateur·rice / expert·e de contenu",
  coordinator: "Coordinateur·rice institutionnel·le",
  admin: "Administrateur·rice",
};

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
      ...readAcademicFields(event.currentTarget),
      showAchievements: data.get("show_achievements") === "on",
      name: String(data.get("name") || "").trim() || user!.display_name,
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
          <span className="badge">{ROLE_LABEL[user.role] ?? user.role}</span>
          <small className="muted">Membre depuis le {formatDate(user.created_at)}</small>
        </section>

        <section className="panel-card">
          <div className="panel-card-head">
            <h2>Profil académique</h2>
          </div>
          <form className="form" onSubmit={saveProfile} onChange={() => setSaved(false)} key={`${profile?.updatedAt}-${catalog.domains.length}`}>
            <label className="field">
              Nom d’usage
              <input className="input" name="name" maxLength={80} defaultValue={user.display_name} onChange={() => setSaved(false)} />
            </label>
            <AcademicProfileFields profile={profile} />
            <label className="check-row terms-check">
              <input type="checkbox" name="show_achievements" defaultChecked={profile?.showAchievements !== false} />
              <span>Afficher les badges de progression sur mon tableau de bord</span>
            </label>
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
            <h2>Notifications</h2>
          </div>
          <p className="muted small">Rappels et nouvelles affichés sous la cloche, en haut de l’écran.</p>
          <NotificationPreferences />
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

        <section className="panel-card settings-about">
          <div className="panel-card-head">
            <h2>À propos de TeachInEnglish</h2>
          </div>
          <p className="muted">
            Une startup algérienne née au département d’anglais de l’Université Larbi Ben M’hidi d’Oum El Bouaghi : le
            projet, l’équipe et l’encadrement.
          </p>
          <Link to="/a-propos" className="btn btn-outline btn-sm">
            Découvrir l’équipe <Icon name="arrowRight" className="icon icon-sm" />
          </Link>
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
