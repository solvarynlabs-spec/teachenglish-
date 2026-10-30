import type { FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { AppShell } from "../components/AppShell";
import { JourneySteps } from "../components/JourneySteps";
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
      name: String(data.get("name") || "").trim() || user?.display_name || "Enseignant·e",
      audience: String(data.get("audience")),
      domain: String(data.get("domain")),
      journeyStep: "diagnostic",
    });
    navigate("/diagnostic");
  }

  const defaultName = profile?.name ?? user?.display_name ?? "";

  return (
    <AppShell>
      <div className="jr">
        <section className="jr-card" aria-labelledby="onboarding-title">
          <Link to="/" className="back-link-inline">
            <Icon name="arrowLeft" className="icon icon-sm" /> Accueil
          </Link>
          <JourneySteps current={1} />
          <h1 id="onboarding-title" className="jr-title">
            Votre profil académique
          </h1>
          <p className="jr-lead">Il personnalise les exemples de cours, de TD et de publication proposés par les agents IA.</p>

          {/* key : remonte le formulaire quand les listes arrivent, pour appliquer les valeurs par défaut */}
          <form className="jr-form" onSubmit={submit} key={`${catalog.domains.length}-${domainParam ?? profile?.domain}`}>
            <div className="jr-field">
              <label htmlFor="ob-name">Prénom ou nom d’usage</label>
              <input
                id="ob-name"
                className="input"
                name="name"
                maxLength={80}
                placeholder="ex. Dr. Benali"
                autoComplete="nickname"
                defaultValue={defaultName}
                aria-describedby="ob-name-hint"
              />
              <p id="ob-name-hint" className="jr-hint">
                Facultatif. Utilisé pour vous saluer sur le tableau de bord.
              </p>
            </div>
            <div className="jr-row">
              <div className="jr-field">
                <label htmlFor="ob-audience">Profil</label>
                <select id="ob-audience" className="select" name="audience" required defaultValue={profile?.audience ?? "professeur"}>
                  {catalog.audiences.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="jr-field">
                <label htmlFor="ob-domain">Discipline</label>
                <select id="ob-domain" className="select" name="domain" required defaultValue={domainParam ?? profile?.domain ?? "pedagogie"}>
                  {catalog.domains.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="jr-actions">
              <button type="submit" className="btn btn-primary btn-lg" disabled={!catalog.domains.length}>
                Passer le test de positionnement <Icon name="arrowRight" className="icon icon-sm" />
              </button>
              <span className="jr-hint">
                <Icon name="clock" className="icon icon-xs" /> Environ 6 minutes
              </span>
            </div>
          </form>
        </section>
      </div>
    </AppShell>
  );
}
