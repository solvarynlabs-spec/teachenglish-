import type { FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { AppShell } from "../components/AppShell";
import { AcademicProfileFields, readAcademicFields } from "../components/AcademicProfileFields";
import { useApp } from "../state/AppContext";

export function OnboardingPage() {
  const { profile, user, catalog, updateProfile } = useApp();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const domainParam = params.get("domain");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    updateProfile({
      ...readAcademicFields(event.currentTarget),
      name: String(data.get("name") || "").trim() || user?.display_name || "Enseignant·e",
      journeyStep: "diagnostic",
    });
    navigate("/diagnostic");
  }

  const defaultName = profile?.name ?? user?.display_name ?? "";

  return (
    <AppShell>
      <div className="panel-page">
        <section className="panel glass rise" aria-labelledby="onboarding-title">
          <Link to="/" className="btn btn-text back-link">
            <Icon name="arrowLeft" /> Accueil
          </Link>
          <p className="eyebrow">Étape 1 sur 4</p>
          <h1 id="onboarding-title">Votre profil académique</h1>
          <p className="muted">
            Il personnalise votre parcours, les exemples de cours, de TD et de publication, et les exercices proposés.
          </p>

          {/* key : remonte le formulaire quand les listes arrivent, pour appliquer les valeurs par défaut */}
          <form className="form onboarding-form" onSubmit={submit} key={`${catalog.domains.length}-${domainParam ?? profile?.domain}`}>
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
            <AcademicProfileFields profile={profile} domainDefault={domainParam} />
            <button type="submit" className="btn btn-primary btn-lg" disabled={!catalog.domains.length}>
              Passer le test de positionnement <Icon name="arrowRight" />
            </button>
          </form>
        </section>
      </div>
    </AppShell>
  );
}
