import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { AppShell, PageHeader } from "../components/AppShell";
import { Icon } from "../components/Icon";
import { api } from "../lib/api";
import { useApp } from "../state/AppContext";
import type { CalendarEvent, EventKind } from "../types";
import { SignInRequired } from "./AccountPages";
import { locale, tr } from "../i18n";

export const KIND_LABEL: Record<EventKind, string> = {
  cours: "Cours",
  examen: "Examen",
  seance: "Séance",
  echeance: "Échéance",
  autre: "Autre",
};

const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** Les 42 jours (6 semaines, lundi en premier) affichés pour un mois. */
function monthGrid(month: Date) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7;
  const start = new Date(first.getFullYear(), first.getMonth(), 1 - offset);
  return Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
}

function toInputDate(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function time(value: string) {
  return new Date(value).toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" });
}

function EventItem({ event, onDelete }: { event: CalendarEvent; onDelete?: (event: CalendarEvent) => void }) {
  return (
    <li className={`cal-event kind-${event.kind}`}>
      <span className="cal-event-time">
        {time(event.starts_at)}
        {event.ends_at && <small>{time(event.ends_at)}</small>}
      </span>
      <span className="cal-event-copy">
        <strong>{event.title}</strong>
        <small>
          {KIND_LABEL[event.kind]}
          {event.scope === "organization" && " · établissement"}
        </small>
        {event.description && <span className="cal-event-desc">{event.description}</span>}
      </span>
      {event.can_edit && onDelete && (
        <button type="button" className="icon-btn cal-delete" onClick={() => onDelete(event)} aria-label={`Supprimer « ${event.title} »`}>
          <Icon name="x" className="icon icon-sm" />
        </button>
      )}
    </li>
  );
}

function EventForm({
  day,
  canPublish,
  onCreated,
  onCancel,
}: {
  day: Date;
  canPublish: boolean;
  onCreated: () => void;
  onCancel: () => void;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const date = String(data.get("date"));
    const start = new Date(`${date}T${String(data.get("start") || "09:00")}`);
    const endValue = String(data.get("end") || "");
    const end = endValue ? new Date(`${date}T${endValue}`) : null;
    if (end && end < start) {
      setError("L’heure de fin doit être après l’heure de début.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.createEvent({
        title: String(data.get("title")),
        description: String(data.get("description") || ""),
        kind: String(data.get("kind")) as EventKind,
        starts_at: start.toISOString(),
        ends_at: end ? end.toISOString() : null,
        scope: data.get("organization") ? "organization" : "personal",
      });
      onCreated();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="form cal-form" onSubmit={submit}>
      <h3>Nouvel événement</h3>
      <label className="field">
        Titre
        <input className="input" name="title" required maxLength={120} placeholder="ex. Séance amphi — L2 Biologie" autoFocus />
      </label>
      <div className="field-row">
        <label className="field">
          Type
          <select className="select" name="kind" defaultValue="cours">
            {(Object.keys(KIND_LABEL) as EventKind[]).map((k) => (
              <option key={k} value={k}>
                {KIND_LABEL[k]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Date
          <input className="input" name="date" type="date" required defaultValue={toInputDate(day)} />
        </label>
      </div>
      <div className="field-row">
        <label className="field">
          Début
          <input className="input" name="start" type="time" required defaultValue="09:00" />
        </label>
        <label className="field">
          <span>
            Fin <small>(facultatif)</small>
          </span>
          <input className="input" name="end" type="time" />
        </label>
      </div>
      <label className="field">
        <span>
          Description <small>(facultatif)</small>
        </span>
        <textarea className="textarea" name="description" rows={2} maxLength={1000} />
      </label>
      {canPublish && (
        <label className="cal-check">
          <input type="checkbox" name="organization" /> Publier pour tout l’établissement
        </label>
      )}
      <div className="cta-row">
        <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
          {busy && <span className="spinner" aria-hidden="true" />}
          Enregistrer
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>
          Annuler
        </button>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

export function CalendarPage() {
  const { user, ready } = useApp();
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selected, setSelected] = useState(() => startOfDay(new Date()));
  const [events, setEvents] = useState<CalendarEvent[] | null>(null);
  const [upcoming, setUpcoming] = useState<CalendarEvent[]>([]);
  const [creating, setCreating] = useState(false);
  const [canPublish, setCanPublish] = useState(false);
  const [error, setError] = useState("");

  const days = useMemo(() => monthGrid(month), [month]);

  const load = useCallback(() => {
    const start = days[0];
    const end = new Date(days[41].getFullYear(), days[41].getMonth(), days[41].getDate() + 1);
    api.calendarEvents(start, end).then(setEvents, (e: Error) => setError(e.message));
    api.upcomingEvents(6).then(setUpcoming, () => undefined);
  }, [days]);

  useEffect(() => {
    if (!user) return;
    load();
  }, [user, load]);

  useEffect(() => {
    if (!user) return;
    api.org().then((org) => setCanPublish(org?.role === "admin"), () => setCanPublish(false));
  }, [user]);

  const byDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const e of events ?? []) {
      const key = startOfDay(new Date(e.starts_at)).toDateString();
      map.set(key, [...(map.get(key) ?? []), e]);
    }
    return map;
  }, [events]);

  function shift(months: number) {
    setMonth((m) => new Date(m.getFullYear(), m.getMonth() + months, 1));
  }

  function goToday() {
    const today = startOfDay(new Date());
    setMonth(new Date(today.getFullYear(), today.getMonth(), 1));
    setSelected(today);
  }

  async function remove(event: CalendarEvent) {
    if (!window.confirm(tr(`Supprimer « ${event.title} » ?`))) return;
    try {
      await api.deleteEvent(event.id);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Suppression impossible.");
    }
  }

  if (!ready) return <AppShell>Chargement…</AppShell>;
  if (!user) {
    return (
      <AppShell>
        <section className="panel-card">
          <SignInRequired title="Calendrier" text="Connectez-vous pour organiser vos séances, examens et échéances." />
        </section>
      </AppShell>
    );
  }

  const today = new Date();
  const dayEvents = byDay.get(selected.toDateString()) ?? [];
  const monthLabel = month.toLocaleDateString(locale(), { month: "long", year: "numeric" });

  return (
    <AppShell>
      <PageHeader
        icon="calendar"
        title="Calendrier"
        subtitle="Vos séances, examens et échéances — et ceux publiés par votre établissement."
        actions={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setCreating(true);
            }}
          >
            <Icon name="plus" className="icon icon-sm" /> Nouvel événement
          </button>
        }
      />
      {error && <p className="form-error">{error}</p>}

      <div className="cal-layout">
        <section className="panel-card cal-month" aria-label={`Calendrier de ${monthLabel}`}>
          <div className="cal-toolbar">
            <h2 className="cal-title">{monthLabel}</h2>
            <div className="cal-nav">
              <button type="button" className="icon-btn" onClick={() => shift(-1)} aria-label="Mois précédent">
                <Icon name="arrowLeft" className="icon icon-sm" />
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={goToday}>
                Aujourd’hui
              </button>
              <button type="button" className="icon-btn" onClick={() => shift(1)} aria-label="Mois suivant">
                <Icon name="arrowRight" className="icon icon-sm" />
              </button>
            </div>
          </div>
          <div className="cal-grid" role="grid">
            {WEEKDAYS.map((d) => (
              <span key={d} className="cal-weekday" role="columnheader">
                {d}
              </span>
            ))}
            {days.map((day) => {
              const list = byDay.get(day.toDateString()) ?? [];
              const outside = day.getMonth() !== month.getMonth();
              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  role="gridcell"
                  className={`cal-day${outside ? " is-outside" : ""}${sameDay(day, today) ? " is-today" : ""}${sameDay(day, selected) ? " is-selected" : ""}`}
                  aria-selected={sameDay(day, selected)}
                  aria-label={`${day.toLocaleDateString(locale(), { weekday: "long", day: "numeric", month: "long" })}${list.length ? tr(`, ${list.length} événement(s)`) : ""}`}
                  onClick={() => {
                    setSelected(startOfDay(day));
                    if (outside) setMonth(new Date(day.getFullYear(), day.getMonth(), 1));
                  }}
                >
                  <span className="cal-day-number">{day.getDate()}</span>
                  {list.slice(0, 2).map((e) => (
                    <span key={e.id} className={`cal-chip kind-${e.kind}`}>
                      {e.title}
                    </span>
                  ))}
                  {list.length > 2 && <span className="cal-more">+{list.length - 2}</span>}
                </button>
              );
            })}
          </div>
          <ul className="cal-legend" aria-label="Légende">
            {(Object.keys(KIND_LABEL) as EventKind[]).map((k) => (
              <li key={k} className={`kind-${k}`}>
                <span aria-hidden="true" /> {KIND_LABEL[k]}
              </li>
            ))}
          </ul>
        </section>

        <aside className="cal-side">
          <section className="panel-card">
            {creating ? (
              <EventForm
                day={selected}
                canPublish={canPublish}
                onCreated={() => {
                  setCreating(false);
                  load();
                }}
                onCancel={() => setCreating(false)}
              />
            ) : (
              <>
                <div className="panel-card-head">
                  <h2>{selected.toLocaleDateString(locale(), { weekday: "long", day: "numeric", month: "long" })}</h2>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCreating(true)}>
                    <Icon name="plus" className="icon icon-sm" /> Ajouter
                  </button>
                </div>
                {events === null ? (
                  <p className="muted">Chargement…</p>
                ) : dayEvents.length ? (
                  <ul className="cal-events">
                    {dayEvents.map((e) => (
                      <EventItem key={e.id} event={e} onDelete={remove} />
                    ))}
                  </ul>
                ) : (
                  <p className="empty-note">Rien de prévu ce jour-là.</p>
                )}
              </>
            )}
          </section>

          <section className="panel-card">
            <div className="panel-card-head">
              <h2>Prochainement</h2>
            </div>
            {upcoming.length ? (
              <ul className="cal-upcoming">
                {upcoming.map((e) => {
                  const date = new Date(e.starts_at);
                  return (
                    <li key={e.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setMonth(new Date(date.getFullYear(), date.getMonth(), 1));
                          setSelected(startOfDay(date));
                        }}
                      >
                        <span className={`cal-date kind-${e.kind}`}>
                          <strong>{date.getDate()}</strong>
                          <small>{date.toLocaleDateString(locale(), { month: "short" })}</small>
                        </span>
                        <span className="cal-upcoming-copy">
                          <strong>{e.title}</strong>
                          <small>
                            {KIND_LABEL[e.kind]} · {time(e.starts_at)}
                            {e.scope === "organization" && " · établissement"}
                          </small>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="empty-note">Aucun événement à venir. Ajoutez vos séances et examens pour les retrouver ici.</p>
            )}
          </section>

          <section className="photo-banner photo-banner-small">
            <img src="/static/img/campus/universite-bejaia.jpg" alt="Entrée de l’Université de Béjaïa" loading="lazy" decoding="async" />
            <div className="photo-banner-copy">
              <strong>Astuce</strong>
              <p>Les administrateurs de votre université peuvent publier les examens pour tous les membres.</p>
            </div>
            <span className="photo-credit">Photo : Vermondo · CC BY-SA 3.0</span>
          </section>
        </aside>
      </div>
    </AppShell>
  );
}
