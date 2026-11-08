import { useState, type FormEvent } from "react";
import { api } from "../lib/api";
import { Icon } from "./Icon";

const REASONS: [string, string][] = [
  ["incorrect", "Information ou correction incorrecte"],
  ["inappropriate", "Contenu inapproprié"],
  ["unclear", "Réponse peu claire"],
  ["other", "Autre"],
];

/** Lets a learner flag an incorrect or inappropriate AI answer for expert review (SRS §5.4). */
export function ReportButton({ source, excerpt, agentId }: { source: "chat" | "correction" | "diagnostic"; excerpt: string; agentId?: string }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setState("sending");
    setError("");
    try {
      await api.reportAI({
        source,
        agent_id: agentId,
        excerpt: excerpt.slice(0, 8000),
        reason: String(data.get("reason")),
        comment: String(data.get("comment") || ""),
      });
      setState("sent");
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Envoi impossible.");
      setState("idle");
    }
  }

  if (state === "sent") {
    return (
      <span className="report-sent muted small">
        <Icon name="check" className="icon icon-sm" /> Merci, signalement transmis à l’équipe pédagogique.
      </span>
    );
  }

  return (
    <span className="report-button">
      <button type="button" className="btn btn-text btn-sm" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <Icon name="shield" className="icon icon-sm" /> Signaler
      </button>
      {open && (
        <form className="report-form" onSubmit={submit}>
          <label className="field">
            Motif
            <select className="select" name="reason" defaultValue="incorrect">
              {REASONS.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Précisions <small>(facultatif)</small>
            <textarea className="textarea" name="comment" rows={2} maxLength={1000} />
          </label>
          <div className="cta-row">
            <button type="submit" className="btn btn-primary btn-sm" disabled={state === "sending"}>
              Envoyer le signalement
            </button>
            <button type="button" className="btn btn-text btn-sm" onClick={() => setOpen(false)}>
              Annuler
            </button>
          </div>
          {error && <p className="form-error">{error}</p>}
        </form>
      )}
    </span>
  );
}
