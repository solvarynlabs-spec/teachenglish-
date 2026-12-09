import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AppShell, PageHeader } from "../components/AppShell";
import { Icon, type IconName } from "../components/Icon";
import { api } from "../lib/api";
import { locale } from "../i18n";
import { useApp } from "../state/AppContext";
import type { LiveAudience, LiveKind, LivePerson, LiveSession, LiveSessionInput } from "../types";

const LEVELS = ["", "A2", "B1", "B2", "C1", "C2"];
const DURATIONS = [30, 45, 60, 90, 120];

function dateParts(iso: string) {
  const date = new Date(iso);
  return {
    day: date.toLocaleDateString(locale(), { day: "2-digit" }),
    month: date.toLocaleDateString(locale(), { month: "short" }),
    weekday: date.toLocaleDateString(locale(), { weekday: "long" }),
    time: date.toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" }),
  };
}

/* ---------- Choix des personnes invitées ---------- */

function PeoplePicker({
  selected,
  onChange,
  onScope,
  kind = "cours",
}: {
  kind?: LiveKind;
  selected: LivePerson[];
  onChange: (people: LivePerson[]) => void;
  onScope?: (scope: "platform" | "organization" | "email") => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<LivePerson[] | null>(null);
  const [scope, setScope] = useState<"platform" | "organization" | "email">("organization");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      api.livePeople(query, kind).then(
        (res) => {
          setResults(res.people);
          setScope(res.scope);
          onScope?.(res.scope);
        },
        () => setResults([])
      );
    }, query ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [query, kind]);

  const chosen = new Set(selected.map((p) => p.id));
  const toggle = (person: LivePerson) =>
    onChange(chosen.has(person.id) ? selected.filter((p) => p.id !== person.id) : [...selected, person]);

  return (
    <div className="people-picker">
      {selected.length > 0 && (
        <ul className="people-chips" aria-label="Personnes invitées">
          {selected.map((person) => (
            <li key={person.id}>
              <span className="avatar-initials" aria-hidden="true">
                {person.name.slice(0, 1).toUpperCase()}
              </span>
              {person.name}
              <button type="button" onClick={() => toggle(person)} aria-label={`Retirer ${person.name}`}>
                <Icon name="x" className="icon icon-sm" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <label className="search people-search">
        <Icon name="search" className="icon icon-sm" />
        <span className="sr-only">Rechercher une personne</span>
        <input
          className="input"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={
            scope === "platform"
              ? "Nom ou e-mail d’un utilisateur…"
              : scope === "email"
                ? "Adresse e-mail exacte de la personne…"
                : "Nom ou e-mail d’un membre de votre établissement…"
          }
          autoComplete="off"
        />
      </label>
      {scope === "email" && !query.includes("@") ? (
        <p className="muted small">Tapez l’adresse e-mail complète d’une personne inscrite sur TeachInEnglish.</p>
      ) : results === null ? (
        <p className="muted small">Chargement…</p>
      ) : results.length === 0 ? (
        <p className="muted small">
          {query.includes("@")
            ? "Aucun compte TeachInEnglish avec cette adresse : la personne doit d’abord créer son compte (bouton « S’inscrire »)."
            : "Aucune personne trouvée."}
        </p>
      ) : (
        <ul className="people-results">
          {results.map((person) => (
            <li key={person.id}>
              <label>
                <input type="checkbox" checked={chosen.has(person.id)} onChange={() => toggle(person)} />
                <span className="avatar-initials" aria-hidden="true">
                  {person.name.slice(0, 1).toUpperCase()}
                </span>
                <span>
                  <strong>{person.name}</strong>
                  <small>{person.email}</small>
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------- Réunion instantanée ou séance planifiée ---------- */

type Mode = "instant" | "planned";

const LIVE_KINDS: { id: LiveKind; label: string; text: string; icon: IconName }[] = [
  { id: "cours", label: "Cours", text: "Le professeur avec ses étudiants", icon: "grad" },
  { id: "conference", label: "Conférence", text: "Des professeurs entre eux, avec l’organisateur", icon: "presentation" },
];

export function ScheduleForm({
  mode,
  canBroadcast = false,
  onCreated,
  onCancel,
}: {
  mode: Mode;
  canBroadcast?: boolean;
  onCreated: (s: LiveSession) => void;
  onCancel: () => void;
}) {
  const { user } = useApp();
  const coordinator = user?.role === "coordinator";
  const [byEmail, setByEmail] = useState(false);
  const instant = mode === "instant";
  const [audience, setAudience] = useState<LiveAudience>(instant || !canBroadcast ? "invited" : coordinator ? "organization" : "platform");
  const [people, setPeople] = useState<LivePerson[]>([]);
  const [kind, setKind] = useState<LiveKind>("cours");
  const [ownLink, setOwnLink] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (audience === "invited" && people.length === 0) {
      setError("Choisissez au moins une personne à inviter.");
      return;
    }
    const data = new FormData(event.currentTarget);
    const local = String(data.get("starts_at") || "");
    const payload: LiveSessionInput = {
      kind,
      title: String(data.get("title") || ""),
      description: String(data.get("description") || ""),
      starts_at: instant ? new Date().toISOString() : local ? new Date(local).toISOString() : "",
      duration_min: Number(data.get("duration_min") || 60),
      meeting_url: ownLink ? String(data.get("meeting_url") || "") : "",
      level: String(data.get("level") || ""),
      scope: audience,
      invitees: audience === "invited" && !byEmail ? people.map((p) => p.id) : [],
      invite_emails: audience === "invited" && byEmail ? people.map((p) => p.email) : [],
      instant,
    };
    setBusy(true);
    setError("");
    try {
      onCreated(await api.createLiveSession(payload));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Création impossible.");
    } finally {
      setBusy(false);
    }
  }

  const audiences: { id: LiveAudience; label: string; icon: IconName }[] = [
    ...(coordinator || !canBroadcast ? [] : [{ id: "platform" as LiveAudience, label: "Tout le monde", icon: "globe" as IconName }]),
    { id: "organization", label: "Mon établissement", icon: "building" },
    { id: "invited", label: "Personnes choisies", icon: "users" },
  ];

  return (
    <form className={`panel-card live-form${instant ? " is-instant" : ""}`} onSubmit={submit}>
      <div className="live-form-head">
        <span className="live-form-icon">
          <Icon name={instant ? "play" : "calendar"} />
        </span>
        <div>
          <h2>{instant ? "Réunion instantanée" : "Planifier un cours en ligne"}</h2>
          <p className="muted small">
            {instant
              ? "La réunion commence maintenant : les personnes choisies sont prévenues et peuvent la rejoindre tout de suite."
              : "Les participants s’inscrivent, reçoivent un rappel et rejoignent la séance 15 min avant le début."}
          </p>
        </div>
      </div>

      <fieldset className="live-audience live-kind">
        <legend>Type d’appel</legend>
        <div className="live-kind-options">
          {LIVE_KINDS.map((k) => (
            <button
              key={k.id}
              type="button"
              aria-pressed={kind === k.id}
              onClick={() => {
                setKind(k.id);
                setPeople([]);
              }}
            >
              <Icon name={k.icon} className="icon" />
              <span>
                <strong>{k.label}</strong>
                <small>{k.text}</small>
              </span>
            </button>
          ))}
        </div>
      </fieldset>

      <label className="field">
        Titre
        <input
          className="input"
          name="title"
          required
          minLength={3}
          maxLength={160}
          defaultValue={instant ? (kind === "conference" ? "Conférence entre professeurs" : "Cours en ligne") : ""}
          key={kind}
          placeholder="ex. Signposting en amphi : atelier pratique"
        />
      </label>

      <fieldset className="live-audience">
        <legend>Avec qui ?</legend>
        <div className="live-audience-options">
          {audiences.map((a) => (
            <button key={a.id} type="button" aria-pressed={audience === a.id} onClick={() => setAudience(a.id)}>
              <Icon name={a.icon} className="icon icon-sm" /> {a.label}
            </button>
          ))}
        </div>
        {audience === "invited" && (
          <PeoplePicker kind={kind} selected={people} onChange={setPeople} onScope={(scope) => setByEmail(scope === "email")} />
        )}
        {audience === "organization" && (
          <p className="muted small">
            {kind === "conference"
              ? "Tous les professeurs de votre établissement sont prévenus."
              : "Tous les membres de votre établissement sont prévenus."}
          </p>
        )}
        {audience === "platform" && (
          <p className="muted small">
            {kind === "conference" ? "Visible par tous les professeurs de la plateforme." : "Visible par tous les comptes de la plateforme."}
          </p>
        )}
      </fieldset>

      <div className="live-form-row">
        {!instant && (
          <label className="field">
            Date et heure
            <input className="input" name="starts_at" type="datetime-local" required />
          </label>
        )}
        <label className="field">
          Durée
          <select className="select" name="duration_min" defaultValue="60">
            {DURATIONS.map((d) => (
              <option key={d} value={d}>
                {d} min
              </option>
            ))}
          </select>
        </label>
        {!instant && (
          <label className="field">
            Niveau
            <select className="select" name="level" defaultValue="">
              {LEVELS.map((l) => (
                <option key={l} value={l}>
                  {l || "Tous niveaux"}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <fieldset className="live-link">
        <legend>Visioconférence</legend>
        <label className="check-row">
          <input type="radio" name="link-mode" checked={!ownLink} onChange={() => setOwnLink(false)} />
          <span>
            <strong>Dans TeachInEnglish</strong> : caméra, micro et partage d’écran directement dans la page (jusqu’à 8 personnes)
          </span>
        </label>
        <label className="check-row">
          <input type="radio" name="link-mode" checked={ownLink} onChange={() => setOwnLink(true)} />
          <span>Utiliser mon propre lien (Google Meet, Zoom…)</span>
        </label>
        {ownLink && (
          <input className="input" name="meeting_url" type="url" required pattern="https://.*" placeholder="https://meet.google.com/…" />
        )}
      </fieldset>

      {!instant && (
        <label className="field">
          Description <small>(facultatif)</small>
          <textarea className="textarea" name="description" rows={2} maxLength={1000} placeholder="Programme, public, matériel à préparer…" />
        </label>
      )}

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="cta-row">
        <button type="submit" className={`btn ${instant ? "live-join" : "btn-primary"}`} disabled={busy}>
          {busy && <span className="spinner" aria-hidden="true" />}
          {instant ? (
            <>
              <Icon name="play" className="icon icon-sm" /> Lancer la réunion
            </>
          ) : (
            "Planifier"
          )}
        </button>
        <button type="button" className="btn btn-text" onClick={onCancel}>
          Annuler
        </button>
      </div>
    </form>
  );
}

/* ---------- Carte d’une séance ---------- */

function SessionCard({ session, onChange, onDelete }: { session: LiveSession; onChange: (s: LiveSession) => void; onDelete: (id: number) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const parts = dateParts(session.starts_at);
  const end = new Date(session.ends_at).toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" });

  async function act(action: () => Promise<LiveSession | unknown>, after?: (value: unknown) => void) {
    setBusy(true);
    setError("");
    try {
      const value = await action();
      if (after) after(value);
      else onChange(value as LiveSession);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    if (!session.meeting_url) return;
    try {
      await navigator.clipboard.writeText(session.meeting_url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <li className={`live-card is-${session.state}`}>
      <div className="live-date" aria-hidden="true">
        <strong>{parts.day}</strong>
        <span>{parts.month}</span>
      </div>
      <div className="live-body">
        <div className="live-tags">
          {session.state === "live" && (
            <span className="live-badge">
              <i /> En direct
            </span>
          )}
          {session.state === "cancelled" && <span className="badge badge-danger">Annulée</span>}
          {session.level && <span className="badge">{session.level}</span>}
          <span className={`badge live-kind-badge is-${session.kind}`}>{session.kind === "conference" ? "Conférence" : "Cours"}</span>
          <span className="badge badge-accent">
            {session.scope === "organization" ? "Mon établissement" : session.scope === "invited" ? "Sur invitation" : "Ouvert à tous"}
          </span>
        </div>
        <h3>{session.title}</h3>
        <p className="live-when">
          <Icon name="clock" className="icon icon-sm" /> <span className="live-weekday">{parts.weekday}</span> · {parts.time} – {end} ·{" "}
          {session.duration_min} min
        </p>
        {session.description && <p className="live-desc">{session.description}</p>}
        {session.invitees.length > 0 && (
          <p className="live-meta">
            <Icon name="users" className="icon icon-sm" /> Invités : {session.invitees.join(", ")}
          </p>
        )}
        <p className="live-meta">
          <Icon name="user" className="icon icon-sm" /> {session.host} · <Icon name="users" className="icon icon-sm" /> {session.attendees}{" "}
          inscrit(s)
        </p>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </div>
      <div className="live-actions">
        {session.in_app && (session.state === "live" || (session.can_edit && session.state === "upcoming")) && (
          <Link className="btn btn-primary live-join" to={`/cours-en-ligne/${session.id}/salle`}>
            <Icon name="play" className="icon icon-sm" /> {session.state === "live" ? "Rejoindre la visio" : "Ouvrir la salle"}
            {session.in_room > 0 && <span className="live-room-count">{session.in_room}</span>}
          </Link>
        )}
        {!session.in_app && session.state === "live" && session.meeting_url && (
          <a className="btn btn-primary live-join" href={session.meeting_url} target="_blank" rel="noopener noreferrer">
            <Icon name="play" className="icon icon-sm" /> Rejoindre
          </a>
        )}
        {(session.state === "upcoming" || session.state === "live") && (
          <button
            type="button"
            className={`btn btn-sm ${session.registered ? "btn-ghost" : "btn-primary"}`}
            disabled={busy}
            aria-pressed={session.registered}
            onClick={() => act(() => api.registerLiveSession(session.id, !session.registered))}
          >
            {session.registered ? (
              <>
                <Icon name="check" className="icon icon-sm" /> Inscrit(e)
              </>
            ) : (
              <>
                <Icon name="bell" className="icon icon-sm" /> M’inscrire
              </>
            )}
          </button>
        )}
        {session.state === "upcoming" && !session.can_edit && (
          <small className="live-note">
            {session.in_app ? "La visio s’ouvre 15 min avant le début." : "Le lien s’active 15 min avant le début."}
          </small>
        )}
        {session.can_edit && (
          <div className="live-host">
            {session.meeting_url && (
              <button type="button" className="btn btn-text btn-sm" onClick={copyLink}>
                <Icon name={copied ? "check" : "file"} className="icon icon-sm" /> {copied ? "Lien copié" : "Copier le lien"}
              </button>
            )}
            {session.state !== "past" && (
              <button
                type="button"
                className="btn btn-text btn-sm"
                disabled={busy}
                onClick={() => act(() => api.setLiveSessionStatus(session.id, session.status === "cancelled" ? "scheduled" : "cancelled"))}
              >
                {session.status === "cancelled" ? "Rétablir" : "Annuler la séance"}
              </button>
            )}
            <button
              type="button"
              className="btn btn-text btn-sm live-delete"
              disabled={busy}
              onClick={() => window.confirm("Supprimer définitivement cette séance ?") && act(() => api.deleteLiveSession(session.id), () => onDelete(session.id))}
            >
              Supprimer
            </button>
          </div>
        )}
      </div>
    </li>
  );
}

/* ---------- Page ---------- */

export function LivePage() {
  const { user, openAccount } = useApp();
  const [when, setWhen] = useState<"upcoming" | "past">("upcoming");
  const [sessions, setSessions] = useState<LiveSession[] | null>(null);
  const [canHost, setCanHost] = useState(false);
  const [canBroadcast, setCanBroadcast] = useState(false);
  const [creating, setCreating] = useState<Mode | null>(null);
  const navigate = useNavigate();
  const [error, setError] = useState("");

  const load = useCallback(() => {
    if (!user) return;
    setSessions(null);
    api.liveSessions(when).then(
      (res) => {
        setSessions(res.sessions);
        setCanHost(res.can_host);
        setCanBroadcast(res.can_broadcast);
        setError("");
      },
      (e: Error) => {
        setSessions([]);
        setError(
          /not found/i.test(e.message)
            ? "Le service des cours en ligne n’est pas encore disponible sur le serveur. Réessayez dans quelques minutes."
            : e.message
        );
      }
    );
  }, [user, when]);

  useEffect(load, [load]);

  // Rafraîchit chaque minute : une séance passe « En direct » sans recharger la page.
  useEffect(() => {
    if (!user) return;
    const timer = window.setInterval(load, 60_000);
    return () => window.clearInterval(timer);
  }, [user, load]);

  const replace = (next: LiveSession) => setSessions((list) => list?.map((s) => (s.id === next.id ? next : s)) ?? null);
  const remove = (id: number) => setSessions((list) => list?.filter((s) => s.id !== id) ?? null);

  return (
    <AppShell>
      <PageHeader
        icon="play"
        photo={{ src: "/static/img/cours/classroom-interaction.jpg", credit: "KSULib · CC BY 2.0" }}
        title="Cours en ligne"
        subtitle="Cours en direct entre un professeur et ses étudiants, et conférences entre professeurs : inscrivez-vous, recevez un rappel, puis rejoignez la visio en un clic."
        actions={
          canHost && !creating ? (
            <div className="live-header-actions">
              <button type="button" className="btn live-join" onClick={() => setCreating("instant")}>
                <Icon name="play" className="icon icon-sm" /> Réunion instantanée
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setCreating("planned")}>
                <Icon name="calendar" className="icon icon-sm" /> Planifier une séance
              </button>
            </div>
          ) : undefined
        }
      />

      {!user ? (
        <section className="panel-card live-guest">
          <Icon name="play" />
          <h2>Connectez-vous pour voir les cours en ligne</h2>
          <p className="muted">Les séances en direct sont réservées aux comptes de la plateforme et de votre établissement.</p>
          <button type="button" className="btn btn-primary" onClick={() => openAccount("login")}>
            Se connecter
          </button>
        </section>
      ) : (
        <>
          {!canHost && (
            <p className="live-role-note">
              <Icon name="bulb" className="icon icon-sm" />
              <span>
                Les appels vidéo sont créés par les <strong>professeurs</strong> (cours) et les <strong>organisateurs</strong>{" "}
                (conférences). Vous rejoignez ici les séances auxquelles vous êtes invité(e).
              </span>
            </p>
          )}
          {creating && (
            <ScheduleForm
              key={creating}
              mode={creating}
              canBroadcast={canBroadcast}
              onCancel={() => setCreating(null)}
              onCreated={(session) => {
                setCreating(null);
                if (creating === "instant" && session.in_app) {
                  navigate(`/cours-en-ligne/${session.id}/salle`);
                  return;
                }
                setWhen("upcoming");
                setSessions((list) => [...(list ?? []), session].sort((a, b) => a.starts_at.localeCompare(b.starts_at)));
              }}
            />
          )}
          <div className="filter-tabs" role="tablist" aria-label="Séances">
            {(
              [
                ["upcoming", "À venir"],
                ["past", "Passées"],
              ] as const
            ).map(([id, label]) => (
              <button key={id} type="button" role="tab" className="filter-tab" aria-selected={when === id} onClick={() => setWhen(id)}>
                {label}
              </button>
            ))}
          </div>
          {error && <p className="form-error">{error}</p>}
          {sessions === null ? (
            <p className="muted">Chargement…</p>
          ) : sessions.length === 0 ? (
            <section className="panel-card live-empty">
              <Icon name="calendar" />
              <p>
                {when === "upcoming"
                  ? canHost
                    ? "Aucune séance prévue. Planifiez la première avec le bouton « Planifier une séance »."
                    : "Aucune séance prévue pour le moment. Vous serez prévenu(e) dès qu’un professeur vous invite à un cours."
                  : "Aucune séance passée."}
              </p>
            </section>
          ) : (
            <ul className="live-list">
              {sessions.map((session) => (
                <SessionCard key={session.id} session={session} onChange={replace} onDelete={remove} />
              ))}
            </ul>
          )}
        </>
      )}
    </AppShell>
  );
}
