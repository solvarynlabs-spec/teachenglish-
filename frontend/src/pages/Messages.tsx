import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import { AppShell, PageHeader, UNREAD_EVENT } from "../components/AppShell";
import { Icon } from "../components/Icon";
import { api } from "../lib/api";
import { initials } from "../lib/profile";
import { useApp } from "../state/AppContext";
import type { Contact, DirectMessage } from "../types";
import { SignInRequired } from "./AccountPages";
import { locale } from "../i18n";

const THREAD_POLL_MS = 6000;
const CONTACTS_POLL_MS = 20000;

/** Les dates SQLite arrivent sans fuseau : elles sont en UTC. */
function toDate(value: string) {
  return new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(value) ? value : `${value}Z`);
}

function shortTime(value: string) {
  const date = toDate(value);
  const today = new Date();
  return date.toDateString() === today.toDateString()
    ? date.toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" })
    : date.toLocaleDateString(locale(), { day: "numeric", month: "short" });
}

function dayLabel(value: string) {
  const date = toDate(value);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Aujourd’hui";
  if (date.toDateString() === yesterday.toDateString()) return "Hier";
  return date.toLocaleDateString(locale(), { weekday: "long", day: "numeric", month: "long" });
}

function Thread({ contact, onSent }: { contact: Contact; onSent: () => void }) {
  const [messages, setMessages] = useState<DirectMessage[] | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const load = useCallback(() => {
    api.messageThread(contact.user_id).then(
      (res) => {
        setMessages(res.messages);
        window.dispatchEvent(new Event(UNREAD_EVENT)); // la conversation marque les messages reçus comme lus
      },
      (e: Error) => setError(e.message)
    );
  }, [contact.user_id]);

  useEffect(() => {
    setMessages(null);
    setDraft("");
    setError("");
    load();
    inputRef.current?.focus();
    const timer = window.setInterval(load, THREAD_POLL_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [messages?.length]);

  async function send(event?: FormEvent) {
    event?.preventDefault();
    const body = draft.trim();
    if (!body || busy) return;
    setBusy(true);
    setError("");
    try {
      const sent = await api.sendMessage(contact.user_id, body);
      setMessages((list) => [...(list ?? []), sent]);
      setDraft("");
      onSent();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Envoi impossible.");
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  }

  function onKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send();
    }
  }

  return (
    <section className="dm-thread" aria-label={`Conversation avec ${contact.display_name}`}>
      <header className="dm-thread-head">
        <span className="avatar-initials dm-avatar" aria-hidden="true">
          {initials(contact.display_name)}
        </span>
        <div>
          <strong>{contact.display_name}</strong>
          <small>
            {contact.email} · {contact.role === "admin" ? "administrateur" : "membre"}
          </small>
        </div>
      </header>

      <div className="dm-log" ref={logRef} aria-live="polite">
        {messages === null && <p className="muted dm-hint">Chargement de la conversation…</p>}
        {messages?.length === 0 && (
          <div className="dm-start">
            <Icon name="mail" />
            <p>
              Commencez la conversation avec <strong>{contact.display_name}</strong>.
            </p>
          </div>
        )}
        {messages?.map((m, i) => {
          const newDay = i === 0 || toDate(messages[i - 1].created_at).toDateString() !== toDate(m.created_at).toDateString();
          return (
            <div key={m.id} className="dm-row">
              {newDay && <p className="dm-day">{dayLabel(m.created_at)}</p>}
              <article className={`dm-bubble${m.from_me ? " is-mine" : ""}`}>
                <p>{m.body}</p>
                <time dateTime={toDate(m.created_at).toISOString()}>
                  {toDate(m.created_at).toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" })}
                  {m.from_me && (m.read ? " · lu" : " · envoyé")}
                </time>
              </article>
            </div>
          );
        })}
      </div>

      <form className="dm-composer" onSubmit={send}>
        <label className="sr-only" htmlFor="dm-input">
          Votre message à {contact.display_name}
        </label>
        <textarea
          id="dm-input"
          ref={inputRef}
          className="textarea"
          rows={Math.min(5, Math.max(1, draft.split("\n").length))}
          maxLength={4000}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKey}
          placeholder={`Écrire à ${contact.display_name}…`}
        />
        <button type="submit" className="btn btn-primary dm-send" disabled={busy || !draft.trim()}>
          {busy ? <span className="spinner" aria-hidden="true" /> : <Icon name="send" />}
          <span className="sr-only">Envoyer</span>
        </button>
      </form>
      <p className="dm-help muted">Entrée pour envoyer · Maj + Entrée pour aller à la ligne</p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

export function MessagesPage() {
  const { user, ready } = useApp();
  const [data, setData] = useState<{ organization: string | null; contacts: Contact[] } | null>(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<number | null>(null);
  const [query, setQuery] = useState("");

  const loadContacts = useCallback(() => {
    api.messageContacts().then(setData, (e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    if (!user) return;
    loadContacts();
    const timer = window.setInterval(loadContacts, CONTACTS_POLL_MS);
    return () => window.clearInterval(timer);
  }, [user, loadContacts]);

  const contacts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.contacts ?? []).filter((c) => !q || `${c.display_name} ${c.email}`.toLowerCase().includes(q));
  }, [data, query]);

  const current = data?.contacts.find((c) => c.user_id === selected) ?? null;

  function open(contact: Contact) {
    setSelected(contact.user_id);
    // La conversation marque les messages comme lus : on rafraîchit les compteurs juste après.
    window.setTimeout(loadContacts, 400);
  }

  if (!ready) return <AppShell>Chargement…</AppShell>;
  if (!user) {
    return (
      <AppShell>
        <section className="panel-card">
          <SignInRequired title="Messagerie" text="Connectez-vous pour échanger avec les membres de votre établissement." />
        </section>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <PageHeader
        icon="mail"
        title="Messagerie"
        subtitle={data?.organization ? `Échangez avec les membres de ${data.organization}.` : "Échangez avec les membres de votre établissement."}
      />
      {error && <p className="form-error">{error}</p>}

      {data && !data.organization ? (
        <section className="photo-banner photo-banner-tall">
          <img src="/static/img/campus/etudiants-djemila.jpg" alt="" loading="lazy" decoding="async" />
          <div className="photo-banner-copy">
            <span className="badge badge-accent">Établissement requis</span>
            <h2>Rejoignez votre université pour échanger avec vos collègues</h2>
            <p>
              La messagerie relie les enseignants, doctorants et administrateurs d’un même établissement. Créez l’espace de
              votre université ou rejoignez-le avec un lien d’invitation.
            </p>
            <Link to="/mon-universite" className="btn btn-primary">
              <Icon name="building" className="icon icon-sm" /> Mon université
            </Link>
          </div>
          <span className="photo-credit">Photo : Dan Sloan · CC BY-SA 2.0</span>
        </section>
      ) : (
        <div className={`dm-layout panel-card${current ? " has-thread" : ""}`}>
          <aside className="dm-contacts" aria-label="Membres de l’établissement">
            <label className="search dm-search">
              <Icon name="search" className="icon icon-sm" />
              <span className="sr-only">Rechercher un membre</span>
              <input className="input" type="search" placeholder="Rechercher un membre…" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
            {!data && <p className="muted dm-hint">Chargement…</p>}
            {data && data.contacts.length === 0 && (
              <div className="dm-empty">
                <Icon name="users" />
                <p>Vous êtes seul·e dans l’établissement pour l’instant.</p>
                <Link to="/mon-universite" className="btn btn-ghost btn-sm">
                  Inviter des collègues
                </Link>
              </div>
            )}
            <ul className="dm-list">
              {contacts.map((c) => (
                <li key={c.user_id}>
                  <button type="button" className="dm-contact" aria-current={c.user_id === selected ? "true" : undefined} onClick={() => open(c)}>
                    <span className="avatar-initials dm-avatar" aria-hidden="true">
                      {initials(c.display_name)}
                    </span>
                    <span className="dm-contact-copy">
                      <span className="dm-contact-top">
                        <strong>{c.display_name}</strong>
                        {c.last_message && <time>{shortTime(c.last_message.created_at)}</time>}
                      </span>
                      <span className="dm-preview">
                        {c.last_message ? `${c.last_message.from_me ? "Vous : " : ""}${c.last_message.body}` : c.role === "admin" ? "Administrateur" : "Membre"}
                      </span>
                    </span>
                    {c.unread > 0 && (
                      <span className="dm-unread" aria-label={`${c.unread} message(s) non lu(s)`}>
                        {c.unread}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </aside>

          {current ? (
            <div className="dm-main">
              <button type="button" className="btn btn-text btn-sm dm-back" onClick={() => setSelected(null)}>
                <Icon name="arrowLeft" className="icon icon-sm" /> Tous les membres
              </button>
              <Thread contact={current} onSent={loadContacts} />
            </div>
          ) : (
            <div className="dm-placeholder">
              <img src="/static/img/campus/etudiants-djemila.jpg" alt="" loading="lazy" decoding="async" />
              <div>
                <h2>Sélectionnez un membre</h2>
                <p className="muted">Vos échanges restent privés entre vous et votre collègue.</p>
              </div>
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
