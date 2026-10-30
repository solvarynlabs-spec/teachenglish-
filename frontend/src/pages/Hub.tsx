import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AppShell, PageHeader } from "../components/AppShell";
import { Icon, type IconName } from "../components/Icon";
import { Badge, BentoGrid, EmptyState, Skeleton, StaggerItem } from "../components/ui";
import { agentIcon, promptForTerm } from "../data/agents";
import { api } from "../lib/api";
import { useApp } from "../state/AppContext";
import type { Term } from "../types";

/* ---------- Outils IA : tous les agents ---------- */

/** Mise en avant : l'agent oral (coach 3D) ouvre la grille. */
const FEATURED = "speaking";

export function ToolsPage() {
  const { catalog, updateProfile, profile } = useApp();
  const navigate = useNavigate();

  function open(agent: string) {
    updateProfile({ preferredAgent: agent, journeyStep: "train" });
    navigate(`/formation?agent=${agent}`);
  }

  const agents = [...catalog.agents].sort((a, b) => Number(b.id === FEATURED) - Number(a.id === FEATURED));

  return (
    <AppShell>
      <PageHeader
        title="Outils IA"
        subtitle="Des assistants spécialisés en anglais pédagogique et académique, adaptés à votre discipline."
        actions={
          profile?.preferredAgent ? (
            <button type="button" className="btn btn-primary" onClick={() => open(profile.preferredAgent!)}>
              Reprendre avec {catalog.agents.find((a) => a.id === profile.preferredAgent)?.name ?? "mon agent"}
              <Icon name="arrowRight" className="icon icon-sm" />
            </button>
          ) : undefined
        }
      />
      <p className="hub-ai-note">
        <Icon name="sparkle" className="icon icon-sm" />
        Les réponses sont générées par l’IA et peuvent contenir des erreurs : gardez un regard critique, votre enseignant a le dernier mot.
      </p>
      {catalog.agents.length ? (
        <BentoGrid className="hub-grid">
          {agents.map((agent) => (
            <StaggerItem key={agent.id} as="article" className={`hub-agent ${agent.id === FEATURED ? "span-8 is-featured" : "span-4"}`}>
              <button type="button" className="hub-agent-btn" onClick={() => open(agent.id)}>
                <span className="hub-agent-icon" aria-hidden="true">
                  <Icon name={agentIcon(agent.id)} />
                </span>
                <span className="hub-agent-copy">
                  {agent.id === FEATURED && <span className="overline">Coach oral 3D · dictée et voix</span>}
                  <strong>{agent.name}</strong>
                  <span className="hub-agent-desc">{agent.description}</span>
                </span>
                <span className="hub-agent-cta">
                  Ouvrir <Icon name="arrowRight" className="icon icon-sm" />
                </span>
              </button>
            </StaggerItem>
          ))}
        </BentoGrid>
      ) : (
        <div className="bento" aria-busy="true" aria-label="Chargement des agents">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="span-4">
              <Skeleton height={150} radius={18} />
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}

/* ---------- Bibliothèque terminologique ---------- */

export function LibraryPage() {
  const { catalog, domainLabel, updateProfile } = useApp();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "";
  const domain = params.get("domaine") ?? "";
  const [terms, setTerms] = useState<Term[] | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    // Compteurs par discipline (tous les termes)
    api.termsAll("").then((res) => {
      const next: Record<string, number> = {};
      res.terms.forEach((t) => (next[t.domain] = (next[t.domain] ?? 0) + 1));
      setCounts(next);
    }, () => undefined);
  }, []);

  useEffect(() => {
    setTerms(null);
    const request = domain ? api.terms(domain, query).then((r) => r.terms) : api.termsAll(query).then((r) => r.terms);
    request.then(setTerms, () => setTerms([]));
  }, [domain, query]);

  function update(next: { q?: string; domaine?: string }) {
    const merged = { q: query, domaine: domain, ...next };
    const entries = Object.entries(merged).filter(([, v]) => v);
    setParams(Object.fromEntries(entries), { replace: true });
  }

  function practise(term: Term) {
    updateProfile({ preferredAgent: "expliquer", journeyStep: "train" });
    navigate(`/formation?agent=expliquer&prompt=${encodeURIComponent(promptForTerm("expliquer", term))}`);
  }

  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <AppShell>
      <PageHeader
        title="Bibliothèque terminologique"
        subtitle="Les équivalents FR ↔ EN de référence, par discipline — ceux que les agents IA utilisent."
      />
      <div className="lib">
        <nav className="lib-cats" aria-label="Disciplines">
          <p className="overline">Disciplines</p>
          <button type="button" className="lib-cat" aria-pressed={!domain} onClick={() => update({ domaine: "" })}>
            <span>Toutes</span>
            <span className="lib-count tabular">{total || "…"}</span>
          </button>
          {catalog.domains.map((d) => (
            <button key={d.id} type="button" className="lib-cat" aria-pressed={domain === d.id} onClick={() => update({ domaine: d.id })}>
              <span>{d.label}</span>
              <span className="lib-count tabular">{counts[d.id] ?? "…"}</span>
            </button>
          ))}
        </nav>
        <section className="lib-main" aria-label="Termes">
          <form
            className="lib-search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              update({ q: String(new FormData(e.currentTarget).get("q") || "").trim() });
            }}
          >
            <label className="sr-only" htmlFor="lib-q">
              Rechercher un terme
            </label>
            <Icon name="search" className="icon icon-sm" />
            <input id="lib-q" className="input" name="q" type="search" placeholder="Rechercher un terme, une définition…" defaultValue={query} key={query} />
            <button type="submit" className="btn btn-primary">
              Rechercher
            </button>
          </form>
          <p className="lib-status" role="status">
            {terms ? `${terms.length} terme(s)` : "Chargement…"}
            {domain && ` · ${domainLabel(domain)}`}
            {query && (
              <>
                {` · « ${query} » `}
                <button type="button" className="link-btn" onClick={() => update({ q: "" })}>
                  Effacer
                </button>
              </>
            )}
          </p>
          {!terms && (
            <div className="lib-list" aria-hidden="true">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} height={120} radius={14} />
              ))}
            </div>
          )}
          {terms && !terms.length && (
            <EmptyState icon="search" title="Aucun terme ne correspond à cette recherche">
              Essayez un autre mot, en français ou en anglais, ou une autre discipline.
            </EmptyState>
          )}
          {terms && terms.length > 0 && (
            <ul className="lib-list">
              {terms.map((term) => (
                <li key={`${term.domain}-${term.fr}-${term.source ?? ""}`} className="lib-term">
                  <div className="lib-term-head">
                    <h3 lang="en">{term.en}</h3>
                    <span className="lib-term-fr">{term.fr}</span>
                  </div>
                  <p className="lib-term-def">{term.definition_fr}</p>
                  {term.example_en && (
                    <p className="lib-term-example" lang="en">
                      “{term.example_en}”
                    </p>
                  )}
                  <div className="lib-term-meta">
                    <Badge tone="primary">{domainLabel(term.domain)}</Badge>
                    {term.source === "org" && (
                      <Badge tone="success" icon="building">
                        Établissement
                      </Badge>
                    )}
                    <button type="button" className="crs-action lib-practise" onClick={() => practise(term)}>
                      S’entraîner <span className="sr-only">avec « {term.en} »</span>
                      <Icon name="arrowRight" className="icon icon-sm" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AppShell>
  );
}

/* ---------- Modules en construction ---------- */

const UPCOMING: Record<string, { icon: IconName; title: string; text: string; points: string[] }> = {
  certifications: {
    icon: "award",
    title: "Mes certifications",
    text: "Examens finaux d’anglais académique et certificats vérifiables en ligne.",
    points: ["Préparation à l’examen", "Évaluation certifiée B2 → C1", "Certificat numérique avec code de vérification"],
  },
  messagerie: {
    icon: "mail",
    title: "Messagerie",
    text: "Échangez avec vos formateurs, vos collègues et l’équipe de support.",
    points: ["Conversations avec les membres de votre université", "Messages du support", "Notifications"],
  },
  calendrier: {
    icon: "calendar",
    title: "Calendrier",
    text: "Vos séances, échéances et examens au même endroit.",
    points: ["Séances individuelles", "Dates d’examen", "Export vers votre agenda"],
  },
};

export function UpcomingPage({ id }: { id: keyof typeof UPCOMING }) {
  const item = UPCOMING[id];
  return (
    <AppShell>
      <PageHeader title={item.title} subtitle={item.text} />
      <section className="soon" aria-labelledby="soon-title">
        <span className="soon-icon" aria-hidden="true">
          <Icon name={item.icon} />
        </span>
        <Badge tone="gold" icon="clock">
          Bientôt disponible
        </Badge>
        <h2 id="soon-title" className="soon-title">
          Ce module arrive bientôt
        </h2>
        <p className="muted">Voici ce qu’il contiendra :</p>
        <ul className="soon-list">
          {item.points.map((p) => (
            <li key={p}>
              <Icon name="check" className="icon icon-sm" /> {p}
            </li>
          ))}
        </ul>
        <div className="soon-actions">
          <Link to="/outils-ia" className="btn btn-primary">
            En attendant, utiliser les outils IA
          </Link>
          <Link to="/tableau-de-bord" className="btn btn-secondary">
            Tableau de bord
          </Link>
        </div>
      </section>
    </AppShell>
  );
}
