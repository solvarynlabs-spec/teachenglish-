import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { initials, nextLevel } from "../lib/profile";
import { ACCOUNT_ITEMS, NAV_ALIASES, NAV_GROUPS, breadcrumbs, type NavItem } from "../lib/routes";
import { useApp } from "../state/AppContext";
import { LogoMark } from "./Art";
import { CommandPalette } from "./CommandPalette";
import { Icon, type IconName } from "./Icon";
import { PageTransition } from "./ui/motion";

export { NAV_ITEMS } from "../lib/routes";

const COLLAPSE_KEY = "teachinenglish_sidebar_collapsed";
const IS_MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

function readCollapsed() {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === "1";
  } catch {
    return false;
  }
}

function writeCollapsed(value: boolean) {
  try {
    localStorage.setItem(COLLAPSE_KEY, value ? "1" : "0");
  } catch {
    // Stockage indisponible (navigation privée) : la préférence n'est simplement pas conservée.
  }
}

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

function SideLink({ item, onNavigate }: { item: NavItem; onNavigate: () => void }) {
  const { pathname } = useLocation();
  return (
    <NavLink
      to={item.to}
      title={item.label}
      className={({ isActive }) =>
        `side-link${item.icon === "sparkle" ? " is-ai" : ""}${
          isActive || NAV_ALIASES[item.to]?.includes(pathname) || pathname.startsWith(`${item.to}/`) ? " active" : ""
        }`
      }
      onClick={onNavigate}
    >
      <Icon name={item.icon} />
      <span className="nav-label">{item.label}</span>
    </NavLink>
  );
}

/** Carte de niveau en bas du menu : niveau CECRL actuel et objectif, ou invitation au test. */
function LevelCard({ onNavigate }: { onNavigate: () => void }) {
  const { profile } = useApp();
  const cefr = profile?.diagnostic?.cefr;
  if (!cefr) {
    return (
      <Link to="/test-de-niveau" className="side-level is-empty" title="Évaluer mon niveau" onClick={onNavigate}>
        <span className="side-level-badge" aria-hidden="true">
          <Icon name="target" className="icon icon-sm" />
        </span>
        <span className="nav-label">
          <strong>Évaluer mon niveau</strong>
          <small>Test de positionnement · 15 min</small>
        </span>
      </Link>
    );
  }
  const target = nextLevel(cefr);
  return (
    <Link to="/feuille-de-route" className="side-level" title={`Niveau ${cefr}`} onClick={onNavigate}>
      <span className={`side-level-badge cefr-${cefr.toLowerCase()}`} aria-hidden="true">
        {cefr}
      </span>
      <span className="nav-label">
        <strong>Niveau {cefr}</strong>
        <small>{target ? `Objectif ${target} · ma feuille de route` : "Niveau maximal atteint"}</small>
      </span>
    </Link>
  );
}

function Sidebar({
  open,
  collapsed,
  onNavigate,
  onToggleCollapsed,
}: {
  open: boolean;
  collapsed: boolean;
  onNavigate: () => void;
  onToggleCollapsed: () => void;
}) {
  return (
    <aside
      className={`sidebar-nav${open ? " is-open" : ""}${collapsed ? " is-collapsed" : ""}`}
      aria-label="Navigation de l’application"
    >
      <BrandLink to="/tableau-de-bord" dark />
      <nav className="side-menu">
        {NAV_GROUPS.map((group) => (
          <div key={group.id} className="side-group" role="group" aria-labelledby={`side-group-${group.id}`}>
            <p id={`side-group-${group.id}`} className="side-group-label">
              {group.label}
            </p>
            {group.items.map((item) => (
              <SideLink key={item.to} item={item} onNavigate={onNavigate} />
            ))}
          </div>
        ))}
      </nav>
      <div className="side-foot">
        <LevelCard onNavigate={onNavigate} />
        {ACCOUNT_ITEMS.map((item) => (
          <SideLink key={item.to} item={item} onNavigate={onNavigate} />
        ))}
        <button
          type="button"
          className="side-link side-collapse"
          aria-pressed={collapsed}
          title={collapsed ? "Déplier le menu" : "Réduire le menu"}
          onClick={onToggleCollapsed}
        >
          <Icon name={collapsed ? "sidebarOpen" : "sidebarClose"} />
          <span className="nav-label">{collapsed ? "Déplier le menu" : "Réduire le menu"}</span>
        </button>
      </div>
    </aside>
  );
}

function UserMenu() {
  const { user, profile, audienceLabel, domainLabel, setAccountOpen, signOut } = useApp();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", onKey);
    };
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
      <button
        ref={triggerRef}
        type="button"
        className="user-chip"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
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
          <hr className="menu-sep" />
          <button
            type="button"
            role="menuitem"
            className="menu-danger"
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

/** `titles` remplace les libellés génériques de fin de fil (« Cours », « Leçon ») par les vrais titres. */
function Breadcrumbs({ titles }: { titles?: string[] }) {
  const { pathname } = useLocation();
  const crumbs = breadcrumbs(pathname);
  titles?.forEach((title, i) => {
    const at = crumbs.length - titles.length + i;
    if (at >= 0 && title) crumbs[at] = { ...crumbs[at], label: title };
  });
  return (
    <nav className="crumbs" aria-label="Fil d’Ariane">
      <ol>
        {crumbs.map((crumb, i) => {
          const last = i === crumbs.length - 1;
          return (
            <li key={`${crumb.label}-${i}`}>
              {crumb.to && !last ? (
                <Link to={crumb.to}>{crumb.label}</Link>
              ) : (
                <span aria-current={last ? "page" : undefined}>{crumb.label}</span>
              )}
              {!last && <Icon name="chevronRight" className="icon icon-xs crumb-sep" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function Topbar({ onMenu, onSearch, titles }: { onMenu: () => void; onSearch: () => void; titles?: string[] }) {
  return (
    <header className="app-topbar">
      <button type="button" className="icon-btn menu-toggle" onClick={onMenu} aria-label="Ouvrir le menu">
        <Icon name="menu" />
      </button>
      <Breadcrumbs titles={titles} />
      <button
        type="button"
        className="search-trigger"
        onClick={onSearch}
        aria-keyshortcuts={IS_MAC ? "Meta+K" : "Control+K"}
      >
        <Icon name="search" className="icon icon-sm" />
        <span className="search-trigger-label">Rechercher une page, un terme…</span>
        <kbd>{IS_MAC ? "⌘ K" : "Ctrl K"}</kbd>
      </button>
      <div className="top-right">
        <span className="lang-pill" title="Interface en français">
          <span className="flag-fr" aria-hidden="true" /> FR
        </span>
        <UserMenu />
      </div>
    </header>
  );
}

/** Après la toute première page, chaque navigation place le focus sur le contenu (lecteurs d'écran). */
let hasNavigated = false;

/**
 * Coque des pages de l'application : barre latérale + barre supérieure.
 * `focus` replie le menu en rail pour la page (leçons) sans changer la préférence enregistrée ;
 * `crumbs` fournit les titres réels des derniers éléments du fil d'Ariane.
 */
export function AppShell({
  children,
  wide = false,
  focus = false,
  crumbs,
}: {
  children: ReactNode;
  wide?: boolean;
  focus?: boolean;
  crumbs?: string[];
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [paletteOpen, setPaletteOpen] = useState(false);
  // En mode focus, le bouton déplie le menu pour la page seulement.
  const [peek, setPeek] = useState(false);
  const railed = focus ? !peek : collapsed;
  const mainRef = useRef<HTMLElement>(null);
  const { pathname } = useLocation();

  useEffect(() => setMenuOpen(false), [pathname]);

  useEffect(() => {
    if (hasNavigated) mainRef.current?.focus({ preventScroll: true });
    hasNavigated = true;
  }, [pathname]);

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen(true);
      } else if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((value) => {
      writeCollapsed(!value);
      return !value;
    });
  }, []);

  return (
    <div className={`app-shell${railed ? " is-collapsed" : ""}`}>
      <Sidebar
        open={menuOpen}
        collapsed={railed}
        onNavigate={() => setMenuOpen(false)}
        onToggleCollapsed={focus ? () => setPeek((v) => !v) : toggleCollapsed}
      />
      {menuOpen && (
        <button type="button" className="shell-backdrop" aria-label="Fermer le menu" onClick={() => setMenuOpen(false)} />
      )}
      <div className="app-main">
        <Topbar onMenu={() => setMenuOpen(true)} onSearch={() => setPaletteOpen(true)} titles={crumbs} />
        <main id="main" ref={mainRef} tabIndex={-1} className={`app-content${wide ? " is-wide" : ""}`}>
          <PageTransition id={pathname}>{children}</PageTransition>
        </main>
      </div>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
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
