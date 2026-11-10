import { useMemo, useState } from "react";
import { AppShell, PageHeader } from "../components/AppShell";
import { Icon } from "../components/Icon";
import { ReportButton } from "../components/ReportButton";
import { ApiError, api } from "../lib/api";
import { useApp } from "../state/AppContext";
import type { WritingCorrection, WritingResult } from "../types";

const MAX_CHARS = 5000;

type Decision = "accepted" | "rejected" | "pending";

function countWords(text: string) {
  return (text.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) ?? []).length;
}

/** Rebuild the text with the accepted corrections only (the learner keeps control, SRS §4.8). */
function applyAccepted(text: string, corrections: WritingCorrection[], decisions: Record<string, Decision>) {
  let out = "";
  let cursor = 0;
  for (const c of corrections) {
    if (decisions[c.id] !== "accepted") continue;
    out += text.slice(cursor, c.start) + c.replacement;
    cursor = c.end;
  }
  return out + text.slice(cursor);
}

export function WritingPage() {
  const { catalog, profile } = useApp();
  const [text, setText] = useState("");
  const [domain, setDomain] = useState(profile?.domain ?? "pedagogie");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<WritingResult | null>(null);
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [active, setActive] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const words = countWords(text);
  const corrected = useMemo(
    () => (result ? applyAccepted(result.text, result.corrections, decisions) : ""),
    [result, decisions]
  );
  const counts = useMemo(() => {
    const values = Object.values(decisions);
    return { accepted: values.filter((d) => d === "accepted").length, pending: values.filter((d) => d === "pending").length };
  }, [decisions]);

  async function submit() {
    setBusy(true);
    setError("");
    setCopied(false);
    try {
      const data = await api.correctWriting(text, domain);
      setResult(data);
      setDecisions(Object.fromEntries(data.corrections.map((c) => [c.id, "pending" as Decision])));
      setActive(data.corrections[0]?.id ?? null);
    } catch (e) {
      setError(e instanceof ApiError || e instanceof Error ? e.message : "La correction a échoué.");
    } finally {
      setBusy(false);
    }
  }

  function decide(id: string, decision: Decision) {
    setDecisions((d) => ({ ...d, [id]: decision }));
    setCopied(false);
  }

  function decideAll(decision: Decision) {
    if (!result) return;
    setDecisions(Object.fromEntries(result.corrections.map((c) => [c.id, decision])));
    setCopied(false);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(corrected);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  function startOver(useCorrected: boolean) {
    if (useCorrected) setText(corrected);
    setResult(null);
    setDecisions({});
    setActive(null);
  }

  return (
    <AppShell wide>
      <div className="writing-page">
      <PageHeader
        icon="pen"
        photo={{ src: "/static/img/outils/correction.jpg", credit: "Alison wood · CC BY 3.0" }}
        title="Correction de texte"
        subtitle="Collez un paragraphe, un abstract ou un e-mail académique : l’IA propose des corrections que vous acceptez ou refusez une par une."
      />
      {!result && (
        <ol className="writing-steps">
          <li>
            <span>1</span> Collez votre texte en anglais
          </li>
          <li>
            <span>2</span> Lisez chaque correction expliquée
          </li>
          <li>
            <span>3</span> Acceptez, refusez, puis copiez le texte final
          </li>
        </ol>
      )}
      {!result ? (
        <section className="panel-card writing-editor">
          <div className="field-row">
            <label className="field">
              Discipline (terminologie)
              <select className="select" value={domain} onChange={(e) => setDomain(e.target.value)}>
                {catalog.domains.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="field">
            Votre texte en anglais
            <textarea
              className="textarea writing-input"
              lang="en"
              rows={12}
              maxLength={MAX_CHARS}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Paste or write your text here (abstract, paragraph, lecture notes, e-mail…)"
              spellCheck={false}
            />
          </label>
          <div className="writing-actions">
            <span className="muted small">
              {words} mots · {text.length} / {MAX_CHARS} caractères
            </span>
            <button type="button" className="btn btn-primary" onClick={submit} disabled={busy || words < 5}>
              {busy && <span className="spinner" aria-hidden="true" />}
              {busy ? "Analyse en cours…" : "Corriger mon texte"} <Icon name="sparkle" />
            </button>
          </div>
          <p className="muted small writing-privacy">
            <Icon name="shield" className="icon icon-sm" /> Votre texte est envoyé au modèle d’IA de la plateforme pour
            l’analyse, puis oublié : il n’est ni enregistré, ni publié, ni partagé. Chaque correction compte comme un message
            dans votre quota du jour.
          </p>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
        </section>
      ) : (
        <div className="writing-result">
          <section className="panel-card writing-original">
            <div className="panel-card-head">
              <h2>Texte original</h2>
              <span className="ai-label">
                <Icon name="sparkle" className="icon icon-sm" /> Corrections générées par l’IA
              </span>
            </div>
            <p className="writing-text" lang="en">
              {renderMarked(result, decisions, active, setActive)}
            </p>
            {result.summary && <p className="writing-summary">{result.summary}</p>}
            <ReportButton
              source="correction"
              excerpt={[result.summary, ...result.corrections.map((c) => `${c.original} → ${c.replacement} (${c.explanation})`)].join("\n")}
            />
          </section>

          <section className="panel-card writing-corrections">
            <div className="panel-card-head">
              <h2>
                Corrections <span className="badge">{result.corrections.length}</span>
              </h2>
              {result.corrections.length > 0 && (
                <span className="writing-bulk">
                  <button type="button" className="btn btn-text btn-sm" onClick={() => decideAll("accepted")}>
                    Tout accepter
                  </button>
                  <button type="button" className="btn btn-text btn-sm" onClick={() => decideAll("rejected")}>
                    Tout refuser
                  </button>
                </span>
              )}
            </div>
            {result.corrections.length === 0 ? (
              <p className="empty-note">Aucune erreur détectée. Consultez les suggestions ci-dessous.</p>
            ) : (
              <ol className="correction-list">
                {result.corrections.map((c) => (
                  <li
                    key={c.id}
                    className={`correction-item is-${decisions[c.id]}${active === c.id ? " is-active" : ""}`}
                    onMouseEnter={() => setActive(c.id)}
                  >
                    <span className={`badge cat-${c.category}`}>{c.category_label}</span>
                    <p className="correction-change" lang="en">
                      <del>{c.original}</del> <Icon name="arrowRight" className="icon icon-sm" /> <ins>{c.replacement || "∅"}</ins>
                    </p>
                    {c.explanation && <p className="muted small">{c.explanation}</p>}
                    <div className="correction-actions">
                      <button
                        type="button"
                        className={`btn btn-sm ${decisions[c.id] === "accepted" ? "btn-primary" : "btn-ghost"}`}
                        aria-pressed={decisions[c.id] === "accepted"}
                        onClick={() => decide(c.id, decisions[c.id] === "accepted" ? "pending" : "accepted")}
                      >
                        <Icon name="check" className="icon icon-sm" /> Accepter
                      </button>
                      <button
                        type="button"
                        className={`btn btn-sm ${decisions[c.id] === "rejected" ? "btn-primary" : "btn-ghost"}`}
                        aria-pressed={decisions[c.id] === "rejected"}
                        onClick={() => decide(c.id, decisions[c.id] === "rejected" ? "pending" : "rejected")}
                      >
                        <Icon name="x" className="icon icon-sm" /> Refuser
                      </button>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="panel-card writing-final">
            <div className="panel-card-head">
              <h2>Version corrigée</h2>
              <span className="muted small">
                {counts.accepted} correction(s) appliquée(s){counts.pending ? <> · {counts.pending} en attente</> : null}
              </span>
            </div>
            <p className="writing-text" lang="en">
              {corrected}
            </p>
            <div className="cta-row">
              <button type="button" className="btn btn-primary btn-sm" onClick={copy}>
                <Icon name={copied ? "check" : "file"} className="icon icon-sm" /> {copied ? "Copié" : "Copier le texte"}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => startOver(true)}>
                <Icon name="refresh" className="icon icon-sm" /> Retravailler cette version
              </button>
              <button type="button" className="btn btn-text btn-sm" onClick={() => startOver(false)}>
                Nouveau texte
              </button>
            </div>
          </section>

          {(result.alternatives.length > 0 || result.suggestions.length > 0) && (
            <section className="panel-card writing-tips">
              {result.alternatives.length > 0 && (
                <>
                  <h2>Expressions plus académiques</h2>
                  <ul className="alternative-list">
                    {result.alternatives.map((a) => (
                      <li key={`${a.original}-${a.suggestion}`}>
                        <span lang="en">
                          <span className="muted">{a.original}</span> <Icon name="arrowRight" className="icon icon-sm" />{" "}
                          <strong>{a.suggestion}</strong>
                        </span>
                        {a.note && <span className="muted small">{a.note}</span>}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {result.suggestions.length > 0 && (
                <>
                  <h2>Pour aller plus loin</h2>
                  <ul className="tips-list">
                    {result.suggestions.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          )}
        </div>
      )}
      </div>
    </AppShell>
  );
}

/** The original text with each correction highlighted (colour = decision). */
function renderMarked(
  result: WritingResult,
  decisions: Record<string, Decision>,
  active: string | null,
  setActive: (id: string) => void
) {
  const parts: React.ReactNode[] = [];
  let cursor = 0;
  for (const c of result.corrections) {
    if (c.start > cursor) parts.push(result.text.slice(cursor, c.start));
    parts.push(
      <mark
        key={c.id}
        className={`writing-mark is-${decisions[c.id]}${active === c.id ? " is-active" : ""}`}
        title={c.replacement}
        onMouseEnter={() => setActive(c.id)}
      >
        {result.text.slice(c.start, c.end)}
      </mark>
    );
    cursor = c.end;
  }
  parts.push(result.text.slice(cursor));
  return parts;
}
