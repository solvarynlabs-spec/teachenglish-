import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { SiteNav } from "../components/SiteNav";
import { useApp } from "../state/AppContext";

export function OnboardingPage() {
  const { profile, user, catalog, updateProfile } = useApp();
  const navigate = useNavigate();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    updateProfile({
      name: String(data.get("name") || "").trim() || user?.display_name || "Enseignant·e",
      audience: String(data.get("audience")),
      domain: String(data.get("domain")),
      journeyStep: "diagnostic",
    });
    navigate("/diagnostic");
  }

  const defaultName = profile?.name ?? user?.display_name ?? "";

  return (
    <div className="page">
      <SiteNav />
      <main id="main" className="panel-page">
        <section className="panel glass rise" aria-labelledby="onboarding-title">
          <Link to="/" className="btn btn-text back-link">
            <Icon name="arrowLeft" /> Accueil
          </Link>
          <p className="eyebrow">Étape 1 sur 4</p>
          <h1 id="onboarding-title">Votre profil académique</h1>
          <p className="muted">Il personnalise les exemples de cours, de TD et de publication.</p>

          {/* key : remonte le formulaire quand les listes arrivent, pour appliquer les valeurs par défaut */}
          <form className="form onboarding-form" onSubmit={submit} key={`${catalog.domains.length}-${profile?.domain}`}>
            <label className="field">
              Prénom ou nom d’usage
              <input
                className="input"
                name="name"
                maxLength={80}
                placeholder="ex. Dr. Benali"
                autoComplete="nickname"
                defaultValue={defaultName}
              />
            </label>
            <div className="field-row">
              <label className="field">
                Profil
                <select className="select" name="audience" required defaultValue={profile?.audience ?? "professeur"}>
                  {catalog.audiences.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                Discipline
                <select className="select" name="domain" required defaultValue={profile?.domain ?? "pedagogie"}>
                  {catalog.domains.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <button type="submit" className="btn btn-primary btn-lg" disabled={!catalog.domains.length}>
              Passer le test de positionnement <Icon name="arrowRight" />
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
