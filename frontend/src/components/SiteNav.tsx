import { Link } from "react-router-dom";
import { initials } from "../lib/profile";
import { useApp } from "../state/AppContext";
import { LogoMark, Wordmark } from "./Art";
import { LangSwitch } from "./LangSwitch";

export function Brand({ subtitle = "Algérie · Enseignement supérieur" }: { subtitle?: string }) {
  return (
    <Link to="/" className="brand" aria-label="TeachInEnglish — accueil">
      <LogoMark />
      <span className="brand-copy">
        <strong>
          <Wordmark />
        </strong>
        <small>{subtitle}</small>
      </span>
    </Link>
  );
}

export function AccountButton({ compact = false }: { compact?: boolean }) {
  const { user, profile, setAccountOpen } = useApp();
  const name = user ? user.display_name || user.email : profile?.name;
  if (!user && !compact) {
    return (
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAccountOpen(true)}>
        Se connecter
      </button>
    );
  }
  return (
    <button
      type="button"
      className="profile-chip"
      onClick={() => setAccountOpen(true)}
      title={user ? "Mon compte" : "Se connecter ou créer un compte"}
    >
      <span className="avatar-initials" aria-hidden="true">
        {user ? initials(name) : "TI"}
      </span>
      <span className="profile-chip-name">{name || "Invité"}</span>
    </button>
  );
}

export function SiteNav() {
  return (
    <header className="site-nav glass">
      <Brand />
      <nav className="site-nav-actions" aria-label="Navigation principale">
        <Link to="/formation" className="btn btn-text">
          Espace formation
        </Link>
        <LangSwitch />
        <AccountButton />
      </nav>
    </header>
  );
}
