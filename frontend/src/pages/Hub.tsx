import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AppShell, PageHeader } from "../components/AppShell";
import { Icon, type IconName } from "../components/Icon";
import { AGENT_ICONS, promptForTerm } from "../data/agents";
import { api } from "../lib/api";
import { useApp } from "../state/AppContext";
import type { Term } from "../types";

/* ---------- Outils IA : tous les agents ---------- */

export function ToolsPage() {
  const { catalog, updateProfile } = useApp();
  const navigate = useNavigate();

  function open(agent: string) {
    updateProfile({ preferredAgent: agent, journeyStep: "train" });
    navigate(`/formation?agent=${agent}`);
  }

  return (
    <AppShell>
      <PageHeader
        icon="sparkle"
        title="Outils IA"
        subtitle="Des assistants spécialisés en anglais pédagogique et académique, adaptés à votre discipline."
      />
      <div className="agents-grid">
        {catalog.agents.map((agent) => (
          <button key={agent.id} type="button" className="agent-card panel-card" onClick={() => open(agent.id)}>
            <span className="agent-card-icon" aria-hidden="true">
              {AGENT_ICONS[agent.id] ?? "✦"}
            </span>
            <strong>{agent.name}</strong>
            <span className="muted">{agent.description}</span>
            <span className="agent-card-cta">
              Ouvrir <Icon name="arrowRight" className="icon icon-sm" />
            </span>
          </button>
        ))}
      </div>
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
        icon="library"
        title="Bibliothèque terminologique"
        subtitle="Les équivalents FR ↔ EN de référence, par discipline — ceux que les agents IA utilisent."
      />
      <div className="library">
        <aside className="panel-card library-cats" aria-label="Disciplines">
          <h2>Disciplines</h2>
          <button type="button" className="cat-row" aria-pressed={!domain} onClick={() => update({ domaine: "" })}>
            <span>Toutes</span>
            <span className="badge">{total || "…"}</span>
          </button>
          {catalog.domains.map((d) => (
            <button key={d.id} type="button" className="cat-row" aria-pressed={domain === d.id} onClick={() => update({ domaine: d.id })}>
              <span>{d.label}</span>
              <span className="badge">{counts[d.id] ?? "…"}</span>
            </button>
          ))}
        </aside>
        <section className="panel-card library-main">
          <form
            className="library-search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              update({ q: String(new FormData(e.currentTarget).get("q") || "").trim() });
            }}
          >
            <Icon name="search" className="icon icon-sm" />
            <input className="input" name="q" type="search" placeholder="Rechercher un terme, une définition…" defaultValue={query} key={query} />
            <button type="submit" className="btn btn-primary">
              Rechercher
            </button>
          </form>
          <p className="muted library-count">
            {terms ? `${terms.length} terme(s)` : "Chargement…"}
            {domain && ` · ${domainLabel(domain)}`}
            {query && ` · « ${query} »`}
          </p>
          <ul className="term-table">
            {terms?.map((term) => (
              <li key={`${term.domain}-${term.fr}-${term.source ?? ""}`}>
                <div>
                  <strong>{term.en}</strong>
                  <span className="muted">{term.fr}</span>
                </div>
                <p>{term.definition_fr}</p>
                {term.example_en && <p className="term-example">“{term.example_en}”</p>}
                <div className="term-meta">
                  <span className="badge badge-accent">{domainLabel(term.domain)}</span>
                  {term.source === "org" && <span className="badge badge-success">Établissement</span>}
                  <button type="button" className="btn btn-text btn-sm" onClick={() => practise(term)}>
                    S’entraîner <Icon name="arrowRight" className="icon icon-sm" />
                  </button>
                </div>
              </li>
            ))}
            {terms && !terms.length && <li className="empty-note">Aucun terme ne correspond à cette recherche.</li>}
          </ul>
        </section>
      </div>
    </AppShell>
  );
}

/* ---------- Modules en construction ---------- */

const UPCOMING: Record<string, { icon: IconName; title: string; text: string; points: string[] }> = {
  cours: {
    icon: "book",
    title: "Mes cours",
    text: "Des parcours structurés par discipline, en modules et leçons, avec suivi de progression.",
    points: ["Core Terminology", "Patient / Student Communication", "Research & Publications", "Clinical & Conference Presentations"],
  },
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
      <PageHeader icon={item.icon} title={item.title} subtitle={item.text} />
      <section className="panel-card upcoming">
        <span className="badge badge-warning">En cours de construction</span>
        <h2>Ce module arrive bientôt</h2>
        <p className="muted">Voici ce qu’il contiendra :</p>
        <ul>
          {item.points.map((p) => (
            <li key={p}>
              <Icon name="check" className="icon icon-sm" /> {p}
            </li>
          ))}
        </ul>
        <div className="cta-row">
          <Link to="/outils-ia" className="btn btn-primary">
            En attendant, utiliser les outils IA
          </Link>
          <Link to="/tableau-de-bord" className="btn btn-outline">
            Tableau de bord
          </Link>
        </div>
      </section>
    </AppShell>
  );
}
