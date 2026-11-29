import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AgentIcon, Icon } from "../components/Icon";
import { ReportButton } from "../components/ReportButton";
import { AppShell } from "../components/AppShell";
import { AgentStudio } from "../components/AgentStudio";
import { themeOf } from "../data/agentThemes";
import { COACH_SHORTCUTS, SUGGESTIONS, promptForTerm, resolveAgent } from "../data/agents";
import { ApiError, api, streamChat } from "../lib/api";
import { initAvatar } from "../lib/avatar";
import { renderMarkdown, stripMarkdown } from "../lib/markdown";
import { sortAlphabetically } from "../lib/alphabet";
import { useDictation, useSpeechSynthesis } from "../lib/speech";
import { tr } from "../i18n";
import { useApp } from "../state/AppContext";
import type { Agent, Option, Term, Usage } from "../types";

const DEFAULT_MODEL = "qwen2.5:7b";

type ChatMessage = { id: number; role: "user" | "assistant"; content: string; pending?: boolean; failed?: boolean };

function preview(text: string) {
  const clean = stripMarkdown(text).replace(/\s+/g, " ").trim();
  return clean.length > 140 ? `${clean.slice(0, 137)}…` : clean;
}

/* ---------- Avatar 3D ---------- */

function AvatarFrame() {
  const ref = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    if (ref.current) initAvatar(ref.current);
  }, []);
  return (
    <iframe
      ref={ref}
      className="avatar-frame"
      title="Coach 3D — Animated Face (Avatar SDK, itSeez3D)"
      allow="autoplay; fullscreen; xr-spatial-tracking"
    />
  );
}

/* ---------- Glossaire ---------- */

function TermsRail({ domain, onUse }: { domain: string; onUse: (term: Term) => void }) {
  const [query, setQuery] = useState("");
  const [data, setData] = useState<{ label: string; terms: Term[] } | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => setQuery(""), [domain]);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      api.terms(domain, query).then(
        (res) => !cancelled && (setData({ label: res.domain_label, terms: res.terms }), setError(false)),
        () => !cancelled && setError(true)
      );
    }, query ? 180 : 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [domain, query]);

  return (
    <aside className="rail glass" aria-label="Glossaire de la discipline">
      <div className="rail-head">
        <h2>Glossaire</h2>
        <span className="muted">{data ? `${tr(data.label)} · ${data.terms.length} termes` : "…"}</span>
      </div>
      <label className="search">
        <Icon name="search" className="icon icon-sm" />
        <span className="sr-only">Rechercher un terme</span>
        <input
          className="input"
          type="search"
          placeholder="Rechercher un terme…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
        />
      </label>
      <div className="terms-list">
        {error && <p className="muted">Impossible de charger le glossaire.</p>}
        {data && !data.terms.length && <p className="muted">Aucun terme trouvé.</p>}
        {data && sortAlphabetically(data.terms, (t) => t.en).map((term) => (
          <button key={`${term.domain}-${term.fr}`} type="button" className="term-card" onClick={() => onUse(term)}>
            <strong>
              {term.fr} <em>↔ {term.en}</em>
            </strong>
            <small>{term.definition_fr}</small>
            {term.source === "org" && <span className="badge badge-accent term-badge">Établissement</span>}
          </button>
        ))}
      </div>
      <p className="rail-note muted">Cliquez sur un terme pour préparer une demande à l’agent sélectionné.</p>
    </aside>
  );
}

/* ---------- Page ---------- */

export function TrainingPage() {
  const { catalog, profile, updateProfile, user, setAccountOpen } = useApp();
  const agents = catalog.agents;
  const [usage, setUsage] = useState<Usage | null>(null);
  const [quotaReached, setQuotaReached] = useState(false);

  useEffect(() => {
    setQuotaReached(false);
    if (user) api.usage().then(setUsage, () => setUsage(null));
    else setUsage(null);
  }, [user]);

  const [params] = useSearchParams();
  const [agentId, setAgentId] = useState<string>(resolveAgent(params.get("agent")) || resolveAgent(profile?.preferredAgent) || "speaking");
  const [domain, setDomain] = useState(profile?.domain || "pedagogie");
  const [audience, setAudience] = useState(profile?.audience || "professeur");
  const [models, setModels] = useState<Option[]>([]);
  const [model, setModel] = useState(DEFAULT_MODEL);
  const [status, setStatus] = useState<{ ok: boolean; title: string; detail: string }>({
    ok: false,
    title: "Vérification de l’IA…",
    detail: "Ollama",
  });

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [input, setInput] = useState(() => params.get("prompt") ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [soundOn, setSoundOn] = useState(true);
  const [bubble, setBubble] = useState("Welcome. Let’s practise academic English for your lectures.");

  const chatRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const nextId = useRef(1);

  const tts = useSpeechSynthesis();
  const dictation = useDictation(setInput);

  const agent: Agent | undefined = useMemo(
    () => agents.find((a) => a.id === agentId) ?? agents[0],
    [agents, agentId]
  );
  const isSpeaking = agent?.id === "speaking";
  const theme = themeOf(agent?.id);
  const disciplineLabel = catalog.domains.find((d) => d.id === domain)?.label ?? domain;
  // Réponses en anglais (dictée EN) : coach oral et simulateur d’enseignement.
  const englishAnswers = isSpeaking || agent?.id === "simulateur";

  useEffect(() => {
    if (agent) setBubble(isSpeaking ? "Great! Let’s practise your English together!" : agent.description);
  }, [agent, isSpeaking]);

  // Le profil enregistré fixe la discipline / le profil de départ.
  useEffect(() => {
    if (profile?.domain) setDomain(profile.domain);
    if (profile?.audience) setAudience(profile.audience);
    if (profile?.preferredAgent && !params.get("agent")) setAgentId(resolveAgent(profile.preferredAgent) ?? "speaking");
  }, [profile?.domain, profile?.audience, profile?.preferredAgent, params]);

  useEffect(() => {
    if (profile && profile.journeyStep !== "train") updateProfile({ journeyStep: "train" });
  }, [profile, updateProfile]);

  useEffect(() => {
    api.models().then(
      (res) => {
        setModels(res.models.length ? res.models : [{ id: res.default, label: res.default }]);
        setModel(res.models.some((m) => m.id === res.default) ? res.default : res.models[0]?.id ?? res.default);
      },
      () => setModels([{ id: DEFAULT_MODEL, label: DEFAULT_MODEL }])
    );
    api.health().then(
      (h) =>
        setStatus(
          h.ollama === "reachable" && h.model_available
            ? { ok: true, title: "IA connectée", detail: "Ollama · local" }
            : { ok: false, title: "IA à vérifier", detail: h.ollama === "reachable" ? "Modèle par défaut absent" : "Ollama injoignable" }
        ),
      () => setStatus({ ok: false, title: "Serveur indisponible", detail: "Démarrez FastAPI" })
    );
  }, []);

  useEffect(() => {
    chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight });
  }, [messages]);

  const resetConversation = useCallback(() => {
    abortRef.current?.abort();
    tts.stop();
    dictation.stop();
    setMessages([]);
    setConversationId(null);
    setError("");
  }, [tts, dictation]);

  function selectAgent(id: string) {
    if (id === agentId) return;
    resetConversation();
    setAgentId(id);
    updateProfile({ preferredAgent: id });
  }

  function changeDomain(value: string) {
    setDomain(value);
    setConversationId(null);
    updateProfile({ domain: value });
  }

  function changeAudience(value: string) {
    setAudience(value);
    setConversationId(null);
    updateProfile({ audience: value });
  }

  function fillInput(text: string) {
    setInput(text);
    inputRef.current?.focus();
  }

  async function send(event?: FormEvent, text?: string) {
    event?.preventDefault();
    const message = (text ?? input).trim();
    if (!message || busy || !agent) return;

    tts.stop();
    dictation.stop();
    setError("");
    if (text === undefined) setInput("");
    setBusy(true);
    const userMsg: ChatMessage = { id: nextId.current++, role: "user", content: message };
    const replyId = nextId.current++;
    setMessages((list) => [...list, userMsg, { id: replyId, role: "assistant", content: "", pending: true }]);
    const update = (patch: Partial<ChatMessage>) =>
      setMessages((list) => list.map((m) => (m.id === replyId ? { ...m, ...patch } : m)));

    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const done = await streamChat(
        { agent_id: agent.id, message, conversation_id: conversationId, domain, audience, model },
        {
          onMeta: (meta) => setConversationId(meta.conversation_id),
          onDelta: (text) => update({ content: text, pending: false }),
        },
        controller.signal
      );
      setConversationId(done.conversation_id);
      update({ content: done.reply, pending: false });
      setBubble(preview(done.reply));
      setUsage((u) => (u ? { ...u, used: u.used + 1, remaining: Math.max(0, u.remaining - 1) } : u));
      if (isSpeaking && soundOn) tts.speak(done.reply);
    } catch (e) {
      if (controller.signal.aborted) return;
      const limited = e instanceof ApiError && e.status === 429;
      setQuotaReached(limited);
      update({
        content: limited ? "Limite quotidienne atteinte." : "Impossible de générer une réponse.",
        pending: false,
        failed: true,
      });
      setError(e instanceof Error ? e.message : "Erreur inattendue.");
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setBusy(false);
      inputRef.current?.focus();
    }
  }

  function onComposerKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send();
    }
  }

  function toggleMic() {
    if (dictation.listening) dictation.stop();
    else {
      tts.stop();
      dictation.start(englishAnswers ? "en-US" : "fr-FR", input);
    }
  }

  const micLang = englishAnswers ? "EN" : "FR";

  return (
    <AppShell wide>
    <div className="training" data-agent={agent?.id} style={{ "--agent": theme.accent, "--agent-soft": theme.soft } as CSSProperties}>
      <div className="workspace">
        <div className="agent-strip" role="tablist" aria-label="Agents IA">
          {agents.map((a) => (
            <button
              key={a.id}
              type="button"
              role="tab"
              className="agent-chip"
              style={{ "--chip": themeOf(a.id).accent } as CSSProperties}
              aria-selected={a.id === agent?.id}
              title={a.description}
              onClick={() => selectAgent(a.id)}
            >
              <span className="agent-icon" aria-hidden="true">
                <AgentIcon id={a.id} className="icon icon-sm" />
              </span>
              {a.name}
            </button>
          ))}
        </div>
        <header className="topbar glass">
          <div className="top-filters">
            <label>
              <span className="sr-only">Discipline</span>
              <select className="select select-sm" value={domain} onChange={(e) => changeDomain(e.target.value)}>
                {catalog.domains.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="sr-only">Profil</span>
              <select className="select select-sm" value={audience} onChange={(e) => changeAudience(e.target.value)}>
                {catalog.audiences.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="top-actions">
            <span className="ai-status-inline" title={status.detail}>
              <span className={`status-dot${status.ok ? " ok" : ""}`} aria-hidden="true" />
              {status.title}
            </span>
            <label>
              <span className="sr-only">Modèle d’IA</span>
              <select
                className="select select-sm"
                value={model}
                onChange={(e) => {
                  setModel(e.target.value);
                  setConversationId(null);
                }}
              >
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
            <Link to="/test-de-niveau" className="btn btn-text btn-sm">
              Feuille de route
            </Link>
            <button type="button" className="icon-btn" onClick={resetConversation} title="Nouvelle conversation">
              <Icon name="plus" label="Nouvelle conversation" />
            </button>
          </div>
        </header>

        {isSpeaking ? (
        <section className={`stage${tts.speaking ? " is-speaking" : ""}`} aria-label="Coach 3D">
          <img className="stage-photo" src="/static/img/room-stage.jpg" alt="" decoding="async" />
          <span className="stage-shade" aria-hidden="true" />
          <div className="stage-avatar">
            <AvatarFrame />
          </div>
          <div className="stage-copy">
            <span className="badge badge-accent">Coach 3D</span>
            <h1>
              {isSpeaking ? (
                <>
                  Speaking <em>3D</em>
                </>
              ) : (
                agent?.name
              )}
            </h1>
            <p>{isSpeaking ? "Entraînez l’anglais d’amphi, de TD et de conférence à l’oral." : agent?.description}</p>
          </div>
          <p className="speech-bubble glass" aria-live="polite">
            {bubble}
          </p>
          <div className="coach-bar glass">
            <div className="coach-shortcuts">
              {COACH_SHORTCUTS.map((s) => (
                <button key={s.id} type="button" className="chip" onClick={() => fillInput(s.prompt)}>
                  {s.label}
                </button>
              ))}
            </div>
            <div className="coach-mic">
              <button
                type="button"
                className={`mic-btn${dictation.listening ? " is-listening" : ""}`}
                onClick={toggleMic}
                disabled={!dictation.supported}
                aria-pressed={dictation.listening}
                title={
                  dictation.supported
                    ? dictation.listening
                      ? "Arrêter la dictée"
                      : "Dicter votre message"
                    : "Dictée vocale non disponible dans ce navigateur (essayez Chrome ou Edge)"
                }
              >
                <Icon name={dictation.listening ? "stop" : "mic"} label="Dictée vocale" />
              </button>
              <span className="mic-label">
                {!dictation.supported
                  ? "Dictée indisponible"
                  : dictation.listening
                    ? `Écoute en cours… (${micLang})`
                    : `Dicter (${micLang})`}
              </span>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              aria-pressed={soundOn}
              onClick={() => {
                if (soundOn) tts.stop();
                setSoundOn(!soundOn);
              }}
              disabled={!tts.supported}
              title="Voix du coach (Speaking 3D)"
            >
              <Icon name={soundOn ? "volume" : "volumeOff"} /> {soundOn ? "Son" : "Muet"}
            </button>
          </div>
        </section>
        ) : (
          agent && (
            <AgentStudio
              key={agent.id}
              agentId={agent.id}
              agentName={agent.name}
              discipline={disciplineLabel}
              busy={busy}
              onSend={(prompt) => send(undefined, prompt)}
            />
          )
        )}

        <section className="chat glass" aria-label="Conversation">
          <div className="chat-log" ref={chatRef} aria-live="polite">
            {messages.length === 0 ? (
              <div className="chat-empty">
                <h2>Prêt quand vous l’êtes</h2>
                <p className="muted">Choisissez une suggestion, un terme du glossaire, ou écrivez votre message.</p>
                <div className="suggestions">
                  {(SUGGESTIONS[agent?.id ?? ""] ?? []).map((s) => (
                    <button key={s} type="button" className="chip" onClick={() => fillInput(tr(s))}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <article key={m.id} className={`message message-${m.role}${m.failed ? " is-failed" : ""}`}>
                  <span className="message-label">{m.role === "user" ? theme.userLabel : theme.aiLabel}</span>
                  {m.role === "assistant" ? (
                    m.pending ? (
                      <div className="typing" aria-label="Réponse en cours">
                        <span />
                        <span />
                        <span />
                      </div>
                    ) : (
                      <>
                        <div className="message-body" dangerouslySetInnerHTML={{ __html: renderMarkdown(m.content) }} />
                        {!m.failed && (
                          <div className="message-meta">
                            <span className="ai-label small">
                              <Icon name="sparkle" className="icon icon-sm" /> Réponse générée par l’IA, à vérifier
                            </span>
                            <ReportButton source="chat" agentId={agent?.id} excerpt={m.content} />
                          </div>
                        )}
                      </>
                    )
                  ) : (
                    <div className="message-body is-plain">{m.content}</div>
                  )}
                </article>
              ))
            )}
          </div>

          <form className="composer" onSubmit={send}>
            <label className="sr-only" htmlFor="composer-input">
              Votre message
            </label>
            <textarea
              id="composer-input"
              ref={inputRef}
              className="textarea"
              rows={1}
              maxLength={8000}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onComposerKey}
              placeholder={isSpeaking ? "Écrivez ou dictez votre réponse en anglais…" : "Écrivez votre message…"}
            />
            <button type="submit" className="btn btn-primary send-btn" disabled={busy || !input.trim()}>
              {busy ? <span className="spinner" aria-hidden="true" /> : <Icon name="send" />}
              <span className="sr-only">Envoyer</span>
            </button>
          </form>
          <p className="composer-hint muted">
            Entrée pour envoyer · Maj + Entrée pour aller à la ligne
            {usage && (
              <span className={usage.remaining <= 3 ? "quota-low" : undefined}>
                {" "}
                · {usage.used} / {usage.limit} messages aujourd’hui ({usage.plan_label})
              </span>
            )}
          </p>
          {quotaReached && !user && (
            <button type="button" className="btn btn-primary btn-sm quota-cta" onClick={() => setAccountOpen(true)}>
              Créer un compte gratuit
            </button>
          )}
          <p className="form-error" role="alert">
            {error || dictation.error}
          </p>
        </section>
      </div>

      <TermsRail domain={domain} onUse={(term) => agent && fillInput(promptForTerm(agent.id, term))} />
    </div>
    </AppShell>
  );
}
