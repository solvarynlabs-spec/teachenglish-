import { useEffect, useState, type CSSProperties } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AppShell, PageHeader } from "../components/AppShell";
import { AgentIcon, Icon } from "../components/Icon";
import { promptForTerm } from "../data/agents";
import { themeOf } from "../data/agentThemes";
import { ALPHABET, groupAlphabetically } from "../lib/alphabet";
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
        photo={{ src: "/static/img/campus/universite-oum-el-bouaghi.jpg", credit: "Université Larbi Ben M’hidi · Oum El Bouaghi" }}
        title="Outils IA"
        subtitle="Six assistants spécialisés en anglais pédagogique et académique, adaptés à votre discipline, et un correcteur de texte."
      />
      <div className="tool-tiles">
        {catalog.agents.map((agent) => {
          const theme = themeOf(agent.id);
          return (
            <button
              key={agent.id}
              type="button"
              className="tool-tile"
              style={{ "--agent": theme.accent, "--agent-soft": theme.soft } as CSSProperties}
              onClick={() => open(agent.id)}
            >
              <span className="tool-tile-photo">
                <img src={theme.photo} alt="" loading="lazy" decoding="async" />
                <span className="studio-kicker">{theme.kicker}</span>
              </span>
              <span className="tool-tile-body">
                <strong>
                  <span className="agent-icon" aria-hidden="true">
                    <AgentIcon id={agent.id} className="icon icon-sm" />
                  </span>
                  {agent.name}
                </strong>
                <span className="muted">{theme.tagline}</span>
                <span className="tool-tile-cta">
                  Ouvrir l’outil <Icon name="arrowRight" className="icon icon-sm" />
                </span>
              </span>
            </button>
          );
        })}
        <button
          type="button"
          className="tool-tile tool-tile-wide"
          style={{ "--agent": "#0f6b5c", "--agent-soft": "#e6f3f0" } as CSSProperties}
          onClick={() => navigate("/correction")}
        >
          <span className="tool-tile-photo">
            <img src="/static/img/outils/correction.jpg" alt="" loading="lazy" decoding="async" />
            <span className="studio-kicker">Écrit académique</span>
          </span>
          <span className="tool-tile-body">
            <strong>
              <span className="agent-icon" aria-hidden="true">
                <Icon name="pen" className="icon icon-sm" />
              </span>
              Correction de texte
            </strong>
            <span className="muted">
              Collez un abstract, un paragraphe ou un e-mail : chaque correction est expliquée, vous l’acceptez ou la refusez.
            </span>
            <span className="tool-tile-cta">
              Corriger un texte <Icon name="arrowRight" className="icon icon-sm" />
            </span>
          </span>
        </button>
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
  // Ordre alphabétique du terme anglais, avec une rubrique par lettre.
  const groups = terms ? groupAlphabetically(terms, (t) => t.en) : [];
  const present = new Set(groups.map((g) => g.letter));

  function jumpTo(letter: string) {
    document.getElementById(`lettre-${letter}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <AppShell>
      <PageHeader
        icon="library"
        photo={{ src: "/static/img/pages/bibliotheque.jpg", credit: "Szalax · CC0" }}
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
          {groups.length > 1 && (
            <nav className="az-bar" aria-label="Aller à la lettre">
              {ALPHABET.map((letter) => (
                <button key={letter} type="button" disabled={!present.has(letter)} onClick={() => jumpTo(letter)}>
                  {letter}
                </button>
              ))}
            </nav>
          )}
          {groups.map((group) => (
            <section key={group.letter} className="az-group" id={`lettre-${group.letter}`} aria-label={`Lettre ${group.letter}`}>
              <h3 className="az-letter">{group.letter}</h3>
              <ul className="term-table">
                {group.items.map((term) => (
                  <li key={`${term.domain}-${term.fr}-${term.source ?? ""}`}>
                    <div>
                      <strong>{term.en}</strong>
                      <span className="muted">{term.fr}</span>
                    </div>
                    {term.definition_en && (
                      <p className="term-def-en" lang="en">
                        {term.definition_en}
                      </p>
                    )}
                    <p className={term.definition_en ? "term-def-fr muted small" : undefined}>{term.definition_fr}</p>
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
              </ul>
            </section>
          ))}
          {terms && !terms.length && <p className="empty-note">Aucun terme ne correspond à cette recherche.</p>}
        </section>
      </div>
    </AppShell>
  );
}
