import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AppShell, PageHeader } from "../components/AppShell";
import { Icon } from "../components/Icon";
import { api } from "../lib/api";
import { locale } from "../i18n";
import { useApp } from "../state/AppContext";
import type { LiveSession, LiveSessionInput } from "../types";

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

/* ---------- Formulaire de planification (formateurs, coordinateurs, administrateurs) ---------- */

function ScheduleForm({ onCreated, onCancel }: { onCreated: (s: LiveSession) => void; onCancel: () => void }) {
  const { user } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const coordinator = user?.role === "coordinator";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const local = String(data.get("starts_at") || "");
    const payload: LiveSessionInput = {
      title: String(data.get("title") || ""),
      description: String(data.get("description") || ""),
      starts_at: local ? new Date(local).toISOString() : "",
      duration_min: Number(data.get("duration_min") || 60),
      meeting_url: String(data.get("meeting_url") || ""),
      level: String(data.get("level") || ""),
      scope: coordinator ? "organization" : (String(data.get("scope") || "platform") as LiveSessionInput["scope"]),
    };
    setBusy(true);
    setError("");
    try {
      onCreated(await api.createLiveSession(payload));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Planification impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="panel-card live-form" onSubmit={submit}>
      <h2>Planifier un cours en ligne</h2>
      <label className="field">
        Titre
        <input className="input" name="title" required minLength={3} maxLength={160} placeholder="ex. Signposting en amphi : atelier pratique" />
      </label>
      <label className="field">
        Description <small>(facultatif)</small>
        <textarea className="textarea" name="description" rows={2} maxLength={1000} placeholder="Programme, public, matériel à préparer…" />
      </label>
      <div className="live-form-row">
        <label className="field">
          Date et heure
          <input className="input" name="starts_at" type="datetime-local" required />
        </label>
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
      </div>
      <label className="field">
        Lien de la visioconférence
        <input className="input" name="meeting_url" type="url" required pattern="https://.*" placeholder="https://meet.google.com/… ou https://zoom.us/j/…" />
      </label>
      {!coordinator && (
        <label className="field">
          Ouvert à
          <select className="select" name="scope" defaultValue="platform">
            <option value="platform">Tous les utilisateurs de la plateforme</option>
            <option value="organization">Les membres de mon établissement</option>
          </select>
        </label>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="cta-row">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy && <span className="spinner" aria-hidden="true" />} Planifier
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
          <span className="badge badge-accent">{session.scope === "organization" ? "Mon établissement" : "Ouvert à tous"}</span>
        </div>
        <h3>{session.title}</h3>
        <p className="live-when">
          <Icon name="clock" className="icon icon-sm" /> <span className="live-weekday">{parts.weekday}</span> · {parts.time} – {end} ·{" "}
          {session.duration_min} min
        </p>
        {session.description && <p className="live-desc">{session.description}</p>}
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
        {session.state === "live" && session.meeting_url && (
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
          <small className="live-note">Le lien s’active 15 min avant le début.</small>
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
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    if (!user) return;
    setSessions(null);
    api.liveSessions(when).then(
      (res) => {
        setSessions(res.sessions);
        setCanHost(res.can_host);
        setError("");
      },
      (e: Error) => setError(e.message)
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
        subtitle="Des séances en direct avec un formateur : inscrivez-vous, recevez un rappel, puis rejoignez la visioconférence en un clic."
        actions={
          canHost && !creating ? (
            <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
              <Icon name="plus" className="icon icon-sm" /> Planifier une séance
            </button>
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
          {creating && (
            <ScheduleForm
              onCancel={() => setCreating(false)}
              onCreated={(session) => {
                setCreating(false);
                setWhen("upcoming");
                setSessions((list) => [...(list ?? []), session].sort((a, b) => a.starts_at.localeCompare(b.starts_at)));
              }}
            />
          )}
          {!canHost && (
            <p className="notice live-hosting-note">
              <Icon name="shield" className="icon icon-sm" />
              <span>
                {
                  "Le bouton « Planifier une séance » apparaît ici pour les administrateurs, formateurs et coordinateurs. Votre compte est un compte apprenant : demandez le rôle Formateur à l’administration (Administration › Comptes) pour créer des séances."
                }
              </span>
            </p>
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
                    : "Aucune séance prévue pour le moment. Vous serez prévenu(e) dès qu’une séance de votre établissement est planifiée."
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
