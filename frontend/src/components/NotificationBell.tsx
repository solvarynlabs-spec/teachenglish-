import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { locale } from "../i18n";
import { api } from "../lib/api";
import { useApp } from "../state/AppContext";
import type { NotificationList } from "../types";
import { Icon } from "./Icon";

const REFRESH_MS = 120000;

/** Notifications and reminders of the signed-in learner (SRS §4.12). */
export function NotificationBell() {
  const { user } = useApp();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [data, setData] = useState<NotificationList | null>(null);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  const load = useCallback(() => {
    if (user) api.notifications().then(setData, () => undefined);
  }, [user]);

  useEffect(() => {
    load();
    const timer = window.setInterval(load, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [load, pathname]);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (box.current && !box.current.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  if (!user) return null;
  const unread = data?.unread ?? 0;

  async function openItem(id: number, link: string) {
    setData(await api.readNotification(id));
    setOpen(false);
    if (link) navigate(link);
  }

  return (
    <div className="notif" ref={box}>
      <button
        type="button"
        className="icon-btn notif-button"
        aria-label={unread ? `Notifications : ${unread} non lue(s)` : "Notifications"}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <Icon name="bell" />
        {unread > 0 && <span className="notif-count">{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && (
        <div className="notif-panel" role="dialog" aria-label="Notifications">
          <div className="notif-head">
            <strong>Notifications</strong>
            {unread > 0 && (
              <button type="button" className="btn btn-text btn-sm" onClick={async () => setData(await api.readAllNotifications())}>
                Tout marquer comme lu
              </button>
            )}
          </div>
          {data?.items.length ? (
            <ul className="notif-list">
              {data.items.map((n) => (
                <li key={n.id}>
                  <button type="button" className={`notif-item${n.read ? "" : " is-unread"}`} onClick={() => openItem(n.id, n.link)}>
                    <span className="notif-kind">{n.kind_label}</span>
                    <strong>{n.title}</strong>
                    {n.body && <span className="muted small">{n.body}</span>}
                    <span className="muted small">
                      {new Date(n.created_at).toLocaleString(locale(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty-note">Aucune notification pour le moment.</p>
          )}
          <button
            type="button"
            className="btn btn-text btn-sm notif-settings"
            onClick={() => {
              setOpen(false);
              navigate("/parametres");
            }}
          >
            <Icon name="settings" className="icon icon-sm" /> Choisir mes notifications
          </button>
        </div>
      )}
    </div>
  );
}

/** Settings: which optional notifications the learner receives. */
export function NotificationPreferences() {
  const [prefs, setPrefs] = useState<Awaited<ReturnType<typeof api.notificationPreferences>> | null>(null);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    api.notificationPreferences().then(setPrefs, () => undefined);
  }, []);
  if (!prefs) return null;

  async function toggle(kind: string, value: boolean) {
    setSaved(false);
    setPrefs(await api.saveNotificationPreferences({ [kind]: value }));
    setSaved(true);
  }

  return (
    <div className="notif-prefs">
      {prefs.kinds.map((k) => (
        <label key={k.id} className="check-row terms-check">
          <input
            type="checkbox"
            checked={k.optional ? prefs.preferences[k.id] !== false : true}
            disabled={!k.optional}
            onChange={(e) => toggle(k.id, e.target.checked)}
          />
          <span>
            {k.label}
            {!k.optional && <small className="muted"> (toujours envoyées)</small>}
          </span>
        </label>
      ))}
      {saved && <span className="muted small">Préférences enregistrées.</span>}
    </div>
  );
}
