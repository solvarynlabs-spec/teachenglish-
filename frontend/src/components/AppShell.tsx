import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { initials } from "../lib/profile";
import { useApp } from "../state/AppContext";
import { LogoMark } from "./Art";
import { Icon, type IconName } from "./Icon";

type NavItem = { to: string; label: string; icon: IconName };

export const NAV_ITEMS: NavItem[] = [
  { to: "/tableau-de-bord", label: "Tableau de bord", icon: "home" },
  { to: "/cours", label: "Mes cours", icon: "book" },
  { to: "/outils-ia", label: "Outils IA", icon: "sparkle" },
  { to: "/test-de-niveau", label: "Test de niveau", icon: "target" },
  { to: "/bibliotheque", label: "Bibliothèque terminologique", icon: "library" },
  { to: "/certifications", label: "Mes certifications", icon: "award" },
  { to: "/messagerie", label: "Messagerie", icon: "mail" },
  { to: "/calendrier", label: "Calendrier", icon: "calendar" },
  { to: "/mon-universite", label: "Mon université", icon: "building" },
  { to: "/parametres", label: "Paramètres", icon: "settings" },
];

export function BrandLink({ to = "/", dark = false }: { to?: string; dark?: boolean }) {
  return (
    <Link to={to} className={`brand${dark ? " brand-dark" : ""}`} aria-label="TeachInEnglish — accueil">
      <LogoMark />
      <span className="brand-copy">
        <strong>TeachInEnglish</strong>
        <small>Learn · Teach · Excel</small>
      </span>
    </Link>
  );
}

/** Pages rattachées à une entrée du menu (pour la mettre en évidence). */
const NAV_ALIASES: Record<string, string[]> = {
  "/test-de-niveau": ["/profil", "/diagnostic", "/feuille-de-route"],
  "/outils-ia": ["/formation"],
};

function Sidebar({ open, onNavigate }: { open: boolean; onNavigate: () => void }) {
  const { pathname } = useLocation();
  return (
    <aside className={`sidebar-nav${open ? " is-open" : ""}`} aria-label="Navigation de l’application">
      <BrandLink to="/tableau-de-bord" dark />
      <nav className="side-menu">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `side-link${isActive || NAV_ALIASES[item.to]?.includes(pathname) ? " active" : ""}`
            }
            onClick={onNavigate}
          >
            <Icon name={item.icon} />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="side-promo">
        <p className="side-promo-title">L’anglais académique, une clé pour votre rayonnement international</p>
        <p className="side-promo-text">Ensemble pour une université algérienne plus connectée.</p>
        <img className="side-promo-photo" src="/static/img/maqam-echahid.jpg" alt="Le Maqam Echahid, à Alger" loading="lazy" decoding="async" />
        <a className="side-promo-credit" href="https://commons.wikimedia.org/wiki/File:Maqam_Echahid_Algiers.jpg" target="_blank" rel="noreferrer">
          Photo : Magharebia · CC BY 2.0
        </a>
      </div>
    </aside>
  );
}

function UserMenu() {
  const { user, profile, audienceLabel, domainLabel, setAccountOpen, signOut } = useApp();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  if (!user) {
    return (
      <button type="button" className="btn btn-primary btn-sm" onClick={() => setAccountOpen(true)}>
        Se connecter
      </button>
    );
  }

  const name = user.display_name || user.email;
  const subtitle = [audienceLabel(profile?.audience), domainLabel(profile?.domain)].filter(Boolean).join(" · ");

  return (
    <div className="user-menu" ref={ref}>
      <button type="button" className="user-chip" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="avatar-initials" aria-hidden="true">
          {initials(name)}
        </span>
        <span className="user-chip-text">
          <strong>{name}</strong>
          <small>{subtitle || user.email}</small>
        </span>
        <Icon name="chevronDown" className="icon icon-sm" />
      </button>
      {open && (
        <div className="menu-popover" role="menu">
          <button type="button" role="menuitem" onClick={() => { setOpen(false); setAccountOpen(true); }}>
            <Icon name="user" className="icon icon-sm" /> Mon compte
          </button>
          <button type="button" role="menuitem" onClick={() => { setOpen(false); navigate("/parametres"); }}>
            <Icon name="settings" className="icon icon-sm" /> Paramètres
          </button>
          {user.is_admin && (
            <button type="button" role="menuitem" onClick={() => { setOpen(false); navigate("/admin"); }}>
              <Icon name="shield" className="icon icon-sm" /> Administration
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={async () => {
              setOpen(false);
              await signOut().catch(() => undefined);
              navigate("/");
            }}
          >
            <Icon name="logout" className="icon icon-sm" /> Se déconnecter
          </button>
        </div>
      )}
    </div>
  );
}

function Topbar({ onMenu }: { onMenu: () => void }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");

  function search(event: FormEvent) {
    event.preventDefault();
    if (query.trim()) navigate(`/bibliotheque?q=${encodeURIComponent(query.trim())}`);
  }

  return (
    <header className="app-topbar">
      <button type="button" className="icon-btn menu-toggle" onClick={onMenu} aria-label="Ouvrir le menu">
        <Icon name="menu" />
      </button>
      <form className="top-search" role="search" onSubmit={search}>
        <Icon name="search" className="icon icon-sm" />
        <label className="sr-only" htmlFor="top-search-input">
          Rechercher un terme
        </label>
        <input
          id="top-search-input"
          type="search"
          placeholder="Rechercher un terme, une définition…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </form>
      <div className="top-right">
        <span className="lang-pill" title="Interface en français">
          <span className="flag-fr" aria-hidden="true" /> FR
        </span>
        <UserMenu />
      </div>
    </header>
  );
}

/** Coque des pages de l'application : barre latérale + barre supérieure. */
export function AppShell({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => setMenuOpen(false), [pathname]);

  return (
    <div className="app-shell">
      <Sidebar open={menuOpen} onNavigate={() => setMenuOpen(false)} />
      {menuOpen && <button type="button" className="shell-backdrop" aria-label="Fermer le menu" onClick={() => setMenuOpen(false)} />}
      <div className="app-main">
        <Topbar onMenu={() => setMenuOpen(true)} />
        <main id="main" className={`app-content${wide ? " is-wide" : ""}`}>
          {children}
        </main>
      </div>
    </div>
  );
}

/** En-tête de page standard (titre, sous-titre, actions). */
export function PageHeader({
  title,
  subtitle,
  icon,
  actions,
  back,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: IconName;
  actions?: ReactNode;
  back?: { to: string; label: string };
}) {
  return (
    <div className="page-header">
      <div className="page-header-main">
        {back && (
          <Link to={back.to} className="back-link-inline">
            <Icon name="arrowLeft" className="icon icon-sm" /> {back.label}
          </Link>
        )}
        <div className="page-title-row">
          {icon && (
            <span className="page-icon" aria-hidden="true">
              <Icon name={icon} />
            </span>
          )}
          <div>
            <h1>{title}</h1>
            {subtitle && <p className="muted">{subtitle}</p>}
          </div>
        </div>
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}
