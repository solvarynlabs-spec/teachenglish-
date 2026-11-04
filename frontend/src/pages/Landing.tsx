import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { BrandLink } from "../components/AppShell";
import { Icon, type IconName } from "../components/Icon";
import { LangSwitch } from "../components/LangSwitch";
import { DemoVideoDialog } from "../components/DemoVideo";
import { api } from "../lib/api";
import { useApp } from "../state/AppContext";

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  { icon: "target", title: "Agent de positionnement", text: "votre band dans les 4 compétences" },
  { icon: "sparkle", title: "4 agents IA", text: "Listening, Reading, Writing, Speaking" },
  { icon: "mic", title: "Voix et micro", text: "écoutes lues, oral transcrit" },
  { icon: "globe", title: "Academic & General", text: "les deux modules IELTS" },
];

const SPECIALTIES: { icon: IconName; title: string; text: string; skill: string; tone: string; photo: string }[] = [
  { icon: "volume", title: "Agent Listening", text: "Des enregistrements lus à voix haute, Sections 1 à 4, et une correction qui cite le script.", skill: "listening", tone: "blue", photo: "/static/img/campus/amphi-medea.jpg" },
  { icon: "book", title: "Agent Reading", text: "Des textes à votre niveau, True / False / Not Given, matching headings et complétion.", skill: "reading", tone: "purple", photo: "/static/img/campus/universite-alger.jpg" },
  { icon: "pen", title: "Agent Writing", text: "Task 1 et Task 2 notées sur les 4 critères officiels, avec corrections et réécriture.", skill: "writing", tone: "orange", photo: "/static/img/campus/usthb.jpg" },
  { icon: "mic", title: "Agent Speaking", text: "Un examinateur vocal pour les Parts 1, 2 et 3, avec un conseil après chaque réponse.", skill: "speaking", tone: "green", photo: "/static/img/campus/etudiants-djemila.jpg" },
];

type Plan = {
  name: string;
  tag?: string;
  price: string;
  unit?: string;
  features: string[];
  cta: string;
  action: "register" | "contact";
  topic?: string;
  highlight?: boolean;
  soon?: boolean;
};

const PLANS: Plan[] = [
  {
    name: "Free",
    tag: "Découverte",
    price: "0 DZD",
    unit: "/ mois",
    features: ["Test de niveau IELTS par l’agent", "Les 4 agents IELTS — 30 messages / jour", "Modules Academic et General"],
    cta: "Commencer gratuitement",
    action: "register",
  },
  {
    name: "Premium",
    tag: "Le plus populaire",
    price: "3 500 DZD",
    unit: "/ mois",
    features: ["Agents IELTS — 300 messages / jour", "Tests de niveau illimités", "Suivi des bands dans le temps", "Corrections Writing détaillées"],
    cta: "Choisir Premium",
    action: "contact",
    topic: "premium",
    highlight: true,
  },
  {
    name: "Certification",
    tag: "Examen final",
    price: "8 000 – 15 000 DZD",
    features: ["Examen blanc complet chronométré", "Rapport détaillé par critère", "Plan de révision avant l’examen"],
    cta: "En savoir plus",
    action: "contact",
    topic: "certification",
    soon: true,
  },
  {
    name: "Contrats universités",
    tag: "Licences en volume",
    price: "100 / 200 / 500",
    unit: "étudiants",
    features: ["Licences pour vos étudiants", "Tarifs préférentiels", "Suivi des bands des étudiants"],
    cta: "Demander un devis",
    action: "contact",
    topic: "universite",
  },
  {
    name: "Add-ons Premium",
    tag: "Séances individuelles",
    price: "5 000 DZD",
    unit: "/ session",
    features: ["Séance 1-to-1 avec un formateur IELTS", "Simulation de l’épreuve orale", "Feedback personnalisé"],
    cta: "Réserver une session",
    action: "contact",
    topic: "seance",
  },
];

const WHY: { icon: IconName; title: string; text: string }[] = [
  { icon: "target", title: "Un vrai niveau de départ", text: "L’agent de positionnement mesure vos 4 compétences avant tout entraînement." },
  { icon: "sparkle", title: "Des agents à votre band", text: "Chaque exercice est calibré juste au-dessus de votre niveau, compétence par compétence." },
  { icon: "shield", title: "Une solution locale", text: "Pensée pour les étudiants et diplômés algériens ; l’IA tourne sur nos serveurs, sans fournisseur tiers." },
  { icon: "rocket", title: "Un suivi jusqu’au jour J", text: "Objectif de band, tests réguliers et progression suivie dans le temps." },
];

function ContactSection({ topic, setTopic }: { topic: string; setTopic: (t: string) => void }) {
  const [state, setState] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form)) as Record<string, string>;
    setBusy(true);
    setState(null);
    try {
      const res = await api.contact(data);
      setState({ ok: true, text: res.detail });
      form.reset();
    } catch (e) {
      setState({ ok: false, text: e instanceof Error ? e.message : "Envoi impossible." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mk-section mk-contact" id="contact" aria-labelledby="contact-title">
      <div className="mk-contact-intro">
        <h2 id="contact-title">Contact & devis</h2>
        <p className="muted">
          Abonnement Premium, licences pour votre université ou séance individuelle : écrivez-nous, nous vous répondons par
          e-mail.
        </p>
      </div>
      <form className="form mk-contact-form panel-card" onSubmit={submit}>
        <div className="field-row">
          <label className="field">
            Nom
            <input className="input" name="name" required minLength={2} maxLength={120} autoComplete="name" />
          </label>
          <label className="field">
            E-mail
            <input className="input" name="email" type="email" required maxLength={254} autoComplete="email" />
          </label>
        </div>
        <div className="field-row">
          <label className="field">
            <span>
              Établissement <small>(facultatif)</small>
            </span>
            <input className="input" name="organization" maxLength={160} autoComplete="organization" />
          </label>
          <label className="field">
            Objet
            <select className="select" name="topic" value={topic} onChange={(e) => setTopic(e.target.value)}>
              <option value="premium">Abonnement Premium</option>
              <option value="universite">Contrat université (devis)</option>
              <option value="certification">Certification</option>
              <option value="seance">Séance individuelle</option>
              <option value="autre">Autre demande</option>
            </select>
          </label>
        </div>
        <label className="field">
          Message
          <textarea className="textarea" name="message" required minLength={10} maxLength={4000} rows={4} />
        </label>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          Envoyer <Icon name="send" className="icon icon-sm" />
        </button>
        {state && <p className={state.ok ? "notice notice-ok" : "form-error"}>{state.text}</p>}
      </form>
    </section>
  );
}

export function LandingPage() {
  const { user, openAccount } = useApp();
  const [topic, setTopic] = useState("premium");
  const [demoOpen, setDemoOpen] = useState(false);

  function choose(plan: Plan) {
    if (plan.action === "register") {
      if (user) window.location.assign("/tableau-de-bord");
      else openAccount("register");
      return;
    }
    setTopic(plan.topic ?? "autre");
    document.getElementById("contact")?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <div className="marketing">
      <header className="mk-nav">
        <div className="mk-nav-inner">
          <BrandLink dark />
          <nav className="mk-links" aria-label="Navigation principale">
            <a href="#top" className="is-current">
              Accueil
            </a>
            <a href="#specialisations">Les agents</a>
            <a href="#outils">Comment ça marche</a>
            <a href="#tarifs">Tarifs</a>
            <a href="#pourquoi">À propos</a>
            <a href="#contact">Contact</a>
          </nav>
          <div className="mk-actions">
            <LangSwitch dark />
            {user ? (
              <Link to="/tableau-de-bord" className="btn btn-primary btn-sm">
                Mon tableau de bord
              </Link>
            ) : (
              <>
                <button type="button" className="btn btn-sm mk-btn-outline" onClick={() => openAccount("login")}>
                  Se connecter
                </button>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => openAccount("register")}>
                  S’inscrire
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <DemoVideoDialog open={demoOpen} onClose={() => setDemoOpen(false)} />
      <main id="main">
        <section className="mk-hero" id="top">
          <div className="mk-hero-copy">
            <p className="mk-pill">
              <Icon name="grad" className="icon icon-sm" /> La préparation IELTS avec des agents IA
            </p>
            <h1>
              Atteignez votre band IELTS,
              <br />
              <span>avec 5 agents IA</span>
            </h1>
            <p className="mk-lead">
              Un agent détecte votre niveau, puis quatre agents vous entraînent en Listening, Reading, Writing et Speaking,
              chacun à votre band. Pour étudier, travailler ou partir à l’international.
            </p>
            <ul className="mk-features">
              {FEATURES.map((f) => (
                <li key={f.title}>
                  <Icon name={f.icon} />
                  <span>
                    <strong>{f.title}</strong>
                    <small>{f.text}</small>
                  </span>
                </li>
              ))}
            </ul>
            <div className="cta-row">
              <Link to="/ielts/test" className="btn btn-primary btn-lg">
                Tester mon niveau gratuitement <Icon name="arrowRight" className="icon icon-sm" />
              </Link>
              <button type="button" className="btn btn-outline btn-lg" onClick={() => setDemoOpen(true)}>
                <Icon name="play" className="icon icon-sm" /> Découvrir la plateforme
              </button>
            </div>
          </div>
          <div className="mk-hero-visual" aria-hidden="true">
            <img className="mk-hero-photo" src="/static/img/campus/universite-alger.jpg" alt="" decoding="async" />
            <p className="mk-script">
              Your band,
              <br />
              your future
            </p>
            <div className="mk-hero-card">
              <span className="flag-dz" />
              <div>
                <strong>Une solution locale pour un défi national</strong>
                <small>Pensée pour les étudiants et diplômés algériens.</small>
              </div>
            </div>
            <span className="mk-hero-credit">Université d’Alger · Photo : Cherif Meriam, CC BY-SA 4.0</span>
          </div>
        </section>

        <section className="mk-section" id="specialisations" aria-labelledby="spec-title">
          <div className="mk-section-head">
            <div>
              <h2 id="spec-title">Quatre agents, quatre compétences</h2>
              <p className="muted">Chaque agent s’adapte au band mesuré dans sa compétence.</p>
            </div>
          </div>
          <div className="mk-spec-grid">
            {SPECIALTIES.map((s) => (
              <Link key={s.title} to={`/ielts/${s.skill}`} className={`mk-spec tone-${s.tone}`}>
                <span className="mk-spec-photo">
                  <img src={s.photo} alt="" loading="lazy" decoding="async" />
                </span>
                <span className="mk-spec-icon">
                  <Icon name={s.icon} />
                </span>
                <strong>{s.title}</strong>
                <p>{s.text}</p>
                <Icon name="arrowRight" className="icon icon-sm mk-spec-arrow" />
              </Link>
            ))}
          </div>
        </section>

        <section className="mk-section mk-tools" id="outils" aria-labelledby="tools-title">
          <div className="mk-section-head">
            <div>
              <h2 id="tools-title">Comment ça marche</h2>
              <p className="muted">De votre niveau actuel à votre band cible, en quatre étapes.</p>
            </div>
          </div>
          <div className="mk-tools-grid">
            {[
              { icon: "target" as IconName, title: "1. Test de niveau", text: "20 minutes : écoutes, textes, un écrit et une minute d’oral." },
              { icon: "chart" as IconName, title: "2. Votre band", text: "Un band par compétence, un overall band et un plan d’entraînement." },
              { icon: "sparkle" as IconName, title: "3. Entraînement", text: "Les 4 agents travaillent juste au-dessus de votre niveau." },
              { icon: "refresh" as IconName, title: "4. Progression", text: "Repassez le test : les agents suivent votre nouveau niveau." },
            ].map((t) => (
              <div key={t.title} className="mk-tool">
                <span className="mk-tool-icon">
                  <Icon name={t.icon} />
                </span>
                <strong>{t.title}</strong>
                <p>{t.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mk-band" id="tarifs" aria-labelledby="pricing-title">
          <div className="mk-section">
            <div className="mk-section-head">
              <div>
                <h2 id="pricing-title">Nos formules d’abonnement</h2>
                <p className="muted">Choisissez la formule qui correspond à vos objectifs.</p>
              </div>
            </div>
            <div className="mk-pricing">
              {PLANS.map((plan) => (
                <article key={plan.name} className={`mk-plan${plan.highlight ? " is-highlight" : ""}`}>
                  <div className="mk-plan-head">
                    <strong>{plan.name}</strong>
                    {plan.tag && <span className={`badge ${plan.highlight ? "badge-accent" : ""}`}>{plan.tag}</span>}
                  </div>
                  <p className="mk-price">
                    {plan.price} {plan.unit && <small>{plan.unit}</small>}
                  </p>
                  <ul>
                    {plan.features.map((f) => (
                      <li key={f}>
                        <Icon name="check" className="icon icon-sm" /> {f}
                      </li>
                    ))}
                  </ul>
                  {plan.soon && <p className="mk-soon">Ouverture des examens prochainement</p>}
                  <button
                    type="button"
                    className={`btn btn-sm btn-block ${plan.highlight ? "btn-primary" : "btn-outline"}`}
                    onClick={() => choose(plan)}
                  >
                    {plan.cta}
                  </button>
                </article>
              ))}
            </div>
            <p className="mk-note muted">
              Paiement sur facture ou virement : votre formule est activée par notre équipe après confirmation.
            </p>
          </div>
        </section>

        <section className="mk-section mk-why" id="pourquoi" aria-labelledby="why-title">
          <div className="mk-why-intro">
            <h2 id="why-title">Pourquoi choisir TeachInEnglish ?</h2>
            <p className="muted">Une approche innovante et adaptée à vos besoins.</p>
            <figure className="mk-why-photo">
              <img src="/static/img/campus/amphi-medea.jpg" alt="Amphithéâtre de l’Université de Médéa" loading="lazy" decoding="async" />
              <figcaption>Amphithéâtre de l’Université de Médéa · Photo : Vikoula5, CC BY-SA 3.0</figcaption>
            </figure>
          </div>
          {WHY.map((w) => (
            <div key={w.title} className="mk-why-item">
              <span className="mk-why-icon">
                <Icon name={w.icon} />
              </span>
              <div>
                <strong>{w.title}</strong>
                <p className="muted">{w.text}</p>
              </div>
            </div>
          ))}
        </section>

        <ContactSection topic={topic} setTopic={setTopic} />
      </main>

      <footer className="mk-footer">
        <div className="mk-footer-inner">
          <div>
            <BrandLink dark />
            <p className="mk-footer-text">La préparation IELTS avec des agents IA, pensée en Algérie.</p>
          </div>
          <div>
            <strong>Liens rapides</strong>
            <a href="#top">Accueil</a>
            <a href="#specialisations">Les agents</a>
            <a href="#outils">Comment ça marche</a>
            <a href="#tarifs">Tarifs</a>
          </div>
          <div>
            <strong>Plateforme</strong>
            <Link to="/ielts/test">Test de niveau IELTS</Link>
            <Link to="/ielts">Espace IELTS</Link>
            <a href="#contact">Contact</a>
          </div>
        </div>
        <div className="mk-footer-bottom">
          <span>© {new Date().getFullYear()} TeachInEnglish. Tous droits réservés.</span>
          <Link to="/confidentialite">Politique de confidentialité</Link>
        </div>
      </footer>
    </div>
  );
}
