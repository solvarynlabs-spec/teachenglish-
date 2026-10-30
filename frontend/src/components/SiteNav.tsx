import { Link } from "react-router-dom";
import { initials } from "../lib/profile";
import { useApp } from "../state/AppContext";
import { BrandLink } from "./AppShell";
import { Icon } from "./Icon";

export function AccountButton({ compact = false }: { compact?: boolean }) {
  const { user, profile, setAccountOpen } = useApp();
  const name = user ? user.display_name || user.email : profile?.name;
  if (!user && !compact) {
    return (
      <button type="button" className="btn btn-primary btn-sm" onClick={() => setAccountOpen(true)}>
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

/** Barre de navigation des pages publiques hors application (confidentialité, liens reçus par e-mail). */
export function SiteNav() {
  return (
    <header className="site-nav">
      <div className="site-nav-inner">
        <BrandLink />
        <nav className="site-nav-actions" aria-label="Navigation principale">
          <Link to="/formation" className="btn btn-text">
            <Icon name="sparkle" className="icon icon-sm" /> Espace formation
          </Link>
          <AccountButton />
        </nav>
      </div>
    </header>
  );
}
