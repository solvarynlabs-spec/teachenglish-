import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { formatDate } from "../components/AccountDialog";
import { Icon } from "../components/Icon";
import { CoordinationPanel } from "../components/Coordination";
import { tr } from "../i18n";
import { api } from "../lib/api";
import { useApp } from "../state/AppContext";
import type { OrgInvitation, OrgMember, OrgTerm, Organization } from "../types";
import { PanelPage, SignInRequired } from "./AccountPages";

type Tab = "coordination" | "members" | "invitations" | "glossary" | "settings";

function errorText(e: unknown, fallback: string) {
  return e instanceof Error ? e.message : fallback;
}

/* ---------- Création ---------- */

function CreateOrg({ onCreated }: { onCreated: (org: Organization) => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      onCreated(await api.createOrg(String(new FormData(event.currentTarget).get("name"))));
    } catch (e) {
      setError(errorText(e, "Création impossible."));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <section className="photo-banner page-hero org-create-hero">
        <img src="/static/img/campus/universite-alger.jpg" alt="Bâtiment principal de l’Université d’Alger" decoding="async" />
        <div className="photo-banner-copy">
          <span className="badge badge-accent">Établissement</span>
          <h1>Créez l’espace de votre université</h1>
          <p>
            Invitez vos collègues et doctorants, échangez par messagerie, publiez le calendrier des examens et ajoutez le
            vocabulaire propre à votre établissement.
          </p>
        </div>
        <span className="photo-credit">Photo : Cherif Meriam · CC BY-SA 4.0</span>
      </section>
      <ul className="org-benefits">
        <li>
          <Icon name="users" /> <span><strong>Membres</strong> Invitez par lien, gérez les rôles.</span>
        </li>
        <li>
          <Icon name="mail" /> <span><strong>Messagerie</strong> Échangez entre collègues.</span>
        </li>
        <li>
          <Icon name="calendar" /> <span><strong>Calendrier</strong> Examens et séances pour tous.</span>
        </li>
        <li>
          <Icon name="library" /> <span><strong>Glossaire</strong> Le vocabulaire de votre université.</span>
        </li>
      </ul>
      <p className="muted">Pour rejoindre un espace existant, ouvrez le lien d’invitation reçu de son administrateur.</p>
      <form className="form" onSubmit={submit}>
        <label className="field">
          Nom de l’établissement
          <input className="input" name="name" required minLength={2} maxLength={120} placeholder="ex. Université des Sciences et de la Technologie Houari Boumediene" />
        </label>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          Créer l’espace
        </button>
        <p className="form-error" role="alert">
          {error}
        </p>
      </form>
    </>
  );
}

/* ---------- Membres ---------- */

function Members({ me }: { me: number }) {
  const [members, setMembers] = useState<OrgMember[] | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(() => api.orgMembers().then(setMembers, (e) => setError(errorText(e, "Chargement impossible."))), []);
  useEffect(() => {
    load();
  }, [load]);

  async function act(action: () => Promise<unknown>) {
    setError("");
    try {
      await action();
      await load();
    } catch (e) {
      setError(errorText(e, "Action impossible."));
    }
  }

  if (!members) return <p className="muted">Chargement…</p>;
  return (
    <>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Membre</th>
              <th>Rôle</th>
              <th>Messages</th>
              <th>Niveau</th>
              <th>Dernière activité</th>
              <th>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.user_id}>
                <td>
                  <strong>{m.display_name || m.email}</strong>
                  <small className="muted">{m.email}</small>
                </td>
                <td>
                  <select
                    className="select select-sm"
                    value={m.role}
                    aria-label={`Rôle de ${m.email}`}
                    onChange={(e) => act(() => api.setMemberRole(m.user_id, e.target.value as "admin" | "member"))}
                  >
                    <option value="member">Membre</option>
                    <option value="admin">Administrateur</option>
                  </select>
                </td>
                <td>{m.messages}</td>
                <td>{m.cefr ? `${m.cefr} · ${m.score} %` : "—"}</td>
                <td>{formatDate(m.last_activity)}</td>
                <td>
                  {m.user_id !== me && (
                    <button
                      type="button"
                      className="btn btn-text btn-sm"
                      onClick={() => {
                        if (window.confirm(tr(`Retirer ${m.email} de l’établissement ?`))) act(() => api.removeMember(m.user_id));
                      }}
                    >
                      Retirer
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="form-error" role="alert">
        {error}
      </p>
    </>
  );
}

/* ---------- Invitations ---------- */

const STATUS_LABEL: Record<OrgInvitation["status"], string> = {
  valid: "Active",
  revoked: "Révoquée",
  expired: "Expirée",
  used_up: "Épuisée",
};

function Invitations() {
  const [invitations, setInvitations] = useState<OrgInvitation[]>([]);
  const [created, setCreated] = useState<OrgInvitation | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(() => api.orgInvitations().then(setInvitations, () => undefined), []);
  useEffect(() => {
    load();
  }, [load]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError("");
    try {
      const invitation = await api.createInvitation(
        data.get("role") as "admin" | "member",
        Number(data.get("max_uses")),
        Number(data.get("days"))
      );
      setCreated(invitation);
      setCopied(false);
      await load();
    } catch (e) {
      setError(errorText(e, "Création impossible."));
    }
  }

  async function copy() {
    if (!created?.link) return;
    try {
      await navigator.clipboard.writeText(created.link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <>
      <form className="form inline-form" onSubmit={create}>
        <label className="field">
          Rôle
          <select className="select" name="role" defaultValue="member">
            <option value="member">Membre</option>
            <option value="admin">Administrateur</option>
          </select>
        </label>
        <label className="field">
          Utilisations max.
          <input className="input" name="max_uses" type="number" min={1} max={500} defaultValue={50} />
        </label>
        <label className="field">
          Valable (jours)
          <input className="input" name="days" type="number" min={1} max={90} defaultValue={14} />
        </label>
        <button type="submit" className="btn btn-primary">
          <Icon name="plus" /> Nouveau lien
        </button>
      </form>
      {created?.link && (
        <div className="notice notice-ok invite-link">
          <p>
            <strong>Lien d’invitation</strong> — copiez-le maintenant, il ne sera plus affiché.
          </p>
          <div className="copy-row">
            <input className="input" readOnly value={created.link} onFocus={(e) => e.target.select()} aria-label="Lien d’invitation" />
            <button type="button" className="btn btn-ghost btn-sm" onClick={copy}>
              {copied ? "Copié" : "Copier"}
            </button>
          </div>
        </div>
      )}
      <p className="form-error" role="alert">
        {error}
      </p>
      <ul className="invite-list">
        {invitations.map((inv) => (
          <li key={inv.id}>
            <span className={`badge ${inv.status === "valid" ? "badge-success" : ""}`}>{STATUS_LABEL[inv.status]}</span>
            <span>
              {inv.role === "admin" ? "Administrateur" : "Membre"} · {inv.uses}/{inv.max_uses} utilisations · expire le{" "}
              {formatDate(inv.expires_at)}
            </span>
            {inv.status === "valid" && (
              <button type="button" className="btn btn-text btn-sm" onClick={() => api.revokeInvitation(inv.id).then(load)}>
                Révoquer
              </button>
            )}
          </li>
        ))}
        {!invitations.length && <li className="muted">Aucune invitation pour l’instant.</li>}
      </ul>
    </>
  );
}

/* ---------- Glossaire ---------- */

const EMPTY_TERM = { domain: "pedagogie", fr: "", en: "", definition_fr: "", example_en: "" };

function Glossary({ canEdit }: { canEdit: boolean }) {
  const { catalog, domainLabel } = useApp();
  const [terms, setTerms] = useState<OrgTerm[]>([]);
  const [editing, setEditing] = useState<(typeof EMPTY_TERM & { id?: number }) | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(() => api.orgTerms().then(setTerms, () => undefined), []);
  useEffect(() => {
    load();
  }, [load]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const data = Object.fromEntries(new FormData(event.currentTarget)) as typeof EMPTY_TERM;
    setError("");
    try {
      if (editing.id) await api.updateOrgTerm(editing.id, data);
      else await api.addOrgTerm(data);
      setEditing(null);
      await load();
    } catch (e) {
      setError(errorText(e, "Enregistrement impossible."));
    }
  }

  return (
    <>
      <p className="muted">
        Ces termes s’ajoutent aux glossaires de la plateforme pour tous les membres : ils apparaissent en tête du glossaire
        et l’IA les utilise comme équivalents de référence.
      </p>
      {canEdit && !editing && (
        <div className="cta-row">
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditing({ ...EMPTY_TERM })}>
            <Icon name="plus" /> Ajouter un terme
          </button>
        </div>
      )}
      {editing && (
        <form className="form term-form glass" onSubmit={save} key={editing.id ?? "new"}>
          <div className="field-row">
            <label className="field">
              Terme (FR)
              <input className="input" name="fr" required maxLength={120} defaultValue={editing.fr} />
            </label>
            <label className="field">
              Équivalent (EN)
              <input className="input" name="en" required maxLength={120} defaultValue={editing.en} />
            </label>
          </div>
          <label className="field">
            Discipline
            <select className="select" name="domain" defaultValue={editing.domain}>
              {catalog.domains.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Définition (FR)
            <input className="input" name="definition_fr" required maxLength={400} defaultValue={editing.definition_fr} />
          </label>
          <label className="field">
            <span>
              Exemple (EN) <small>(facultatif)</small>
            </span>
            <input className="input" name="example_en" maxLength={400} defaultValue={editing.example_en} />
          </label>
          <div className="cta-row">
            <button type="submit" className="btn btn-primary btn-sm">
              Enregistrer
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(null)}>
              Annuler
            </button>
          </div>
        </form>
      )}
      <p className="form-error" role="alert">
        {error}
      </p>
      <ul className="org-terms">
        {terms.map((t) => (
          <li key={t.id} className="term-card">
            <strong>
              {t.fr} <em>↔ {t.en}</em>
            </strong>
            <small>
              {domainLabel(t.domain)} · {t.definition_fr}
            </small>
            {canEdit && (
              <span className="term-actions">
                <button type="button" className="btn btn-text btn-sm" onClick={() => setEditing({ ...t, example_en: t.example_en ?? "" })}>
                  Modifier
                </button>
                <button
                  type="button"
                  className="btn btn-text btn-sm"
                  onClick={() => window.confirm(tr(`Supprimer « ${t.fr} » ?`)) && api.deleteOrgTerm(t.id).then(load)}
                >
                  Supprimer
                </button>
              </span>
            )}
          </li>
        ))}
        {!terms.length && <li className="muted">Aucun terme propre à l’établissement pour l’instant.</li>}
      </ul>
    </>
  );
}

/* ---------- Paramètres ---------- */

function Settings({ org, onChange }: { org: Organization; onChange: () => void }) {
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  async function rename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try {
      await api.renameOrg(String(new FormData(event.currentTarget).get("name")));
      setSaved(true);
      onChange();
    } catch (e) {
      setError(errorText(e, "Modification impossible."));
    }
  }
  return (
    <form className="form" onSubmit={rename}>
      <label className="field">
        Nom de l’établissement
        <input className="input" name="name" required minLength={2} maxLength={120} defaultValue={org.name} onChange={() => setSaved(false)} />
      </label>
      <div className="cta-row">
        <button type="submit" className="btn btn-primary btn-sm">
          Enregistrer
        </button>
        {saved && <span className="muted">Enregistré.</span>}
      </div>
      <p className="form-error" role="alert">
        {error}
      </p>
    </form>
  );
}

/* ---------- Page ---------- */

export function OrganizationPage() {
  const { user, ready } = useApp();
  const [org, setOrg] = useState<Organization | null | undefined>(undefined);
  const [tab, setTab] = useState<Tab>("coordination");
  const [error, setError] = useState("");

  const load = useCallback(() => {
    api.org().then(setOrg, () => setOrg(null));
  }, []);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  async function leave() {
    if (!window.confirm(tr("Quitter l’établissement ? Son plan et son glossaire ne s’appliqueront plus à votre compte."))) return;
    setError("");
    try {
      await api.leaveOrg();
      setOrg(null);
    } catch (e) {
      setError(errorText(e, "Impossible de quitter l’établissement."));
    }
  }

  if (!ready) return <PanelPage shell>Chargement…</PanelPage>;
  if (!user)
    return (
      <PanelPage shell>
        <SignInRequired title="Espace établissement" text="Connectez-vous pour créer ou gérer l’espace de votre établissement." />
      </PanelPage>
    );
  if (org === undefined) return <PanelPage shell>Chargement…</PanelPage>;
  if (org === null)
    return (
      <PanelPage shell>
        <CreateOrg onCreated={setOrg} />
      </PanelPage>
    );

  const isAdmin = org.role === "admin";
  const isCoordinator = isAdmin || user.role === "coordinator";
  const tabs: [Tab, string][] = [
    ...(isCoordinator ? ([["coordination", "Pilotage"]] as [Tab, string][]) : []),
    ...(isAdmin
      ? ([
          ["members", "Membres"],
          ["invitations", "Invitations"],
        ] as [Tab, string][])
      : []),
    ["glossary", "Glossaire"],
    ...(isAdmin ? ([["settings", "Paramètres"]] as [Tab, string][]) : []),
  ];
  const current = tabs.some(([id]) => id === tab) ? tab : tabs[0][0];

  return (
    <PanelPage wide shell>
      <section className="photo-banner page-hero org-hero">
        <img src="/static/img/campus/universite-tlemcen.jpg" alt="Portail de l’Université de Tlemcen" decoding="async" />
        <div className="photo-banner-copy">
          <span className="badge badge-accent">Établissement</span>
          <h1>{org.name}</h1>
          <div className="hero-meta">
            <span className="hero-chip">
              <Icon name="award" className="icon icon-sm" /> Plan {org.plan_label}
            </span>
            <span className="hero-chip">
              <Icon name="users" className="icon icon-sm" /> {org.members} / {org.seats} places
            </span>
            <span className="hero-chip">
              <Icon name="shield" className="icon icon-sm" /> {isAdmin ? "Administrateur" : isCoordinator ? "Coordinateur" : "Membre"}
            </span>
          </div>
          <div className="cta-row">
            <Link to="/messagerie" className="btn btn-primary btn-sm">
              <Icon name="mail" className="icon icon-sm" /> Écrire aux membres
            </Link>
            <Link to="/calendrier" className="btn btn-sm hero-btn">
              <Icon name="calendar" className="icon icon-sm" /> Calendrier
            </Link>
            <button type="button" className="btn btn-sm hero-btn" onClick={leave}>
              Quitter
            </button>
          </div>
        </div>
        <span className="photo-credit">Photo : Riad Salih · CC BY 4.0</span>
      </section>
      <p className="form-error" role="alert">
        {error}
      </p>
      <div className="tabs org-tabs" role="tablist">
        {tabs.map(([id, label]) => (
          <button key={id} type="button" role="tab" className="tab" aria-selected={current === id} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      <div role="tabpanel">
        {current === "coordination" && <CoordinationPanel />}
        {current === "members" && <Members me={user.id} />}
        {current === "invitations" && <Invitations />}
        {current === "glossary" && <Glossary canEdit={isAdmin} />}
        {current === "settings" && <Settings org={org} onChange={load} />}
      </div>
    </PanelPage>
  );
}
