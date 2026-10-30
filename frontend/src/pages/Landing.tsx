import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { BrandLink } from "../components/AppShell";
import { Icon, type IconName } from "../components/Icon";
import { Reveal } from "../components/ui";
import { api } from "../lib/api";
import { useApp } from "../state/AppContext";

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  { icon: "grad", title: "Parcours par discipline", text: "8 spécialités universitaires" },
  { icon: "sparkle", title: "12 agents IA", text: "explication, traduction, quiz…" },
  { icon: "target", title: "Test adaptatif", text: "niveau CECRL indicatif" },
  { icon: "building", title: "Espaces universités", text: "membres, glossaire, suivi" },
];

const SPECIALTIES: { icon: IconName; title: string; text: string; domain: string; tone: string }[] = [
  { icon: "stetho", title: "Médecine & Santé", text: "Terminologie médicale, communication avec les patients, publications scientifiques…", domain: "medecine", tone: "blue" },
  { icon: "cog", title: "Ingénierie & Technologie", text: "Vocabulaire technique, présentations, informatique, recherche et innovation…", domain: "genie", tone: "green" },
  { icon: "flask", title: "Sciences & Recherche", text: "Physique, biologie, rédaction académique, conférences internationales…", domain: "physique", tone: "purple" },
  { icon: "book", title: "Sciences sociales & Humanités", text: "Économie, pédagogie, communication, rédaction et publications…", domain: "economie", tone: "orange" },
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
    features: ["Test de niveau adaptatif", "Glossaires par discipline", "12 agents IA — 30 messages / jour"],
    cta: "Commencer gratuitement",
    action: "register",
  },
  {
    name: "Premium",
    tag: "Le plus populaire",
    price: "3 500 DZD",
    unit: "/ mois",
    features: ["Tous les parcours spécialisés", "Agents IA — 300 messages / jour", "Suivi de progression détaillé", "Bibliothèque terminologique complète"],
    cta: "Choisir Premium",
    action: "contact",
    topic: "premium",
    highlight: true,
  },
  {
    name: "Certification",
    tag: "Examen final",
    price: "8 000 – 15 000 DZD",
    features: ["Préparation à l’examen", "Évaluation certifiée", "Badge numérique + certificat"],
    cta: "En savoir plus",
    action: "contact",
    topic: "certification",
    soon: true,
  },
  {
    name: "Contrats universités",
    tag: "Licences en volume",
    price: "100 / 200 / 500",
    unit: "professeurs",
    features: ["Espace établissement dédié", "Tarifs préférentiels", "Glossaire propre à l’université", "Suivi des membres"],
    cta: "Demander un devis",
    action: "contact",
    topic: "universite",
  },
  {
    name: "Add-ons Premium",
    tag: "Séances individuelles",
    price: "5 000 DZD",
    unit: "/ session",
    features: ["Séance 1-to-1 avec un expert", "Simulation de cours ou de soutenance", "Feedback personnalisé"],
    cta: "Réserver une session",
    action: "contact",
    topic: "seance",
  },
];

const WHY: { icon: IconName; title: string; text: string }[] = [
  { icon: "sparkle", title: "IA au service de votre réussite", text: "Des agents spécialisés pour expliquer, traduire, corriger et vous entraîner à l’oral." },
  { icon: "users", title: "Spécialisation par domaine", text: "Vocabulaire, exemples et exercices adaptés à votre discipline universitaire." },
  { icon: "shield", title: "Une solution locale", text: "Pensée pour les enseignants algériens ; l’IA tourne sur nos serveurs, sans fournisseur tiers." },
  { icon: "rocket", title: "Un accompagnement continu", text: "Test de positionnement, feuille de route et progression suivie dans le temps." },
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
      <Reveal className="mk-contact-intro">
        <p className="overline">Contact & devis</p>
        <h2 id="contact-title" className="mk-h2">
          Parlons de votre projet
        </h2>
        <p className="mk-lead-sm">
          Abonnement Premium, licences pour votre université ou séance individuelle : écrivez-nous, nous vous répondons par
          e-mail.
        </p>
        <ul className="mk-contact-points">
          <li>
            <Icon name="building" className="icon icon-sm" /> Devis pour 100, 200 ou 500 enseignants
          </li>
          <li>
            <Icon name="clock" className="icon icon-sm" /> Réponse sous deux jours ouvrés
          </li>
          <li>
            <Icon name="shield" className="icon icon-sm" /> Paiement sur facture ou virement
          </li>
        </ul>
      </Reveal>
      <Reveal delay={0.08}>
        <form className="form mk-contact-form" onSubmit={submit}>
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
            <textarea className="textarea" name="message" required minLength={10} maxLength={4000} rows={5} />
          </label>
          <button type="submit" className="btn btn-primary btn-lg" disabled={busy} aria-busy={busy}>
            {busy && <span className="spinner" aria-hidden="true" />}
            Envoyer <Icon name="send" className="icon icon-sm" />
          </button>
          <div role="status">{state && <p className={state.ok ? "notice notice-ok" : "form-error"}>{state.text}</p>}</div>
        </form>
      </Reveal>
    </section>
  );
}

/** Aperçu du produit (décoratif) : niveau, compétences et un échange avec un agent. */
function ProductPreview() {
  const skills = [
    { label: "Cours magistral", value: 72, color: "var(--skill-lecture)" },
    { label: "Vocabulaire", value: 81, color: "var(--skill-vocab)" },
    { label: "Interaction", value: 58, color: "var(--skill-interaction)" },
    { label: "Recherche", value: 66, color: "var(--skill-research)" },
  ];
  return (
    <div className="mk-preview" aria-hidden="true">
      <div className="mk-preview-window">
        <div className="mk-preview-bar">
          <span />
          <span />
          <span />
        </div>
        <div className="mk-preview-body">
          <div className="mk-preview-level">
            <small>Niveau indicatif</small>
            <div>
              <span className="cefr cefr-b2 cefr-lg">B2</span>
              <span className="mk-preview-target">
                <Icon name="arrowRight" className="icon icon-xs" /> C1
              </span>
            </div>
          </div>
          <div className="mk-preview-skills">
            {skills.map((s) => (
              <div key={s.label}>
                <span>{s.label}</span>
                <span className="mk-preview-track">
                  <span style={{ width: `${s.value}%`, background: s.color }} />
                </span>
                <b>{s.value}</b>
              </div>
            ))}
          </div>
          <div className="mk-preview-chat">
            <p className="mk-preview-user">How do I announce the plan of my lecture?</p>
            <p className="mk-preview-ai">
              <span className="pill pill-ai">
                <Icon name="sparkle" className="icon icon-xs" /> IA
              </span>
              Try: “Today we’ll look at three points. First…”
            </p>
          </div>
        </div>
      </div>
      <div className="mk-preview-local">
        <span className="flag-dz" />
        <div>
          <strong>Une solution locale pour un défi national</strong>
          <small>Pensée pour et avec les universités algériennes.</small>
        </div>
      </div>
    </div>
  );
}

export function LandingPage() {
  const { user, openAccount } = useApp();
  const [topic, setTopic] = useState("premium");
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  function choose(plan: Plan) {
    if (plan.action === "register") {
      if (user) window.location.assign("/tableau-de-bord");
      else openAccount("register");
      return;
    }
    setTopic(plan.topic ?? "autre");
    document.getElementById("contact")?.scrollIntoView({ behavior: "smooth" });
  }

  const mainPlans = PLANS.slice(0, 3);
  const extraPlans = PLANS.slice(3);

  return (
    <div className="marketing">
      <header className={`mk-nav${scrolled ? " is-scrolled" : ""}`}>
        <div className="mk-nav-inner">
          <BrandLink />
          <nav className="mk-links" aria-label="Navigation principale">
            <a href="#top" aria-current="page">
              Accueil
            </a>
            <a href="#specialisations">Formations</a>
            <a href="#outils">Outils IA</a>
            <a href="#tarifs">Tarifs</a>
            <a href="#pourquoi">À propos</a>
            <a href="#contact">Contact</a>
          </nav>
          <div className="mk-actions">
            {user ? (
              <Link to="/tableau-de-bord" className="btn btn-primary btn-sm">
                Mon tableau de bord <Icon name="arrowRight" className="icon icon-sm" />
              </Link>
            ) : (
              <>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => openAccount("login")}>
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

      <main id="main">
        {/* ---------- Hero ---------- */}
        <section className="mk-hero" id="top" aria-labelledby="hero-title">
          <div className="mk-hero-inner">
            <div className="mk-hero-copy">
              <p className="mk-kicker">
                <Icon name="grad" className="icon icon-sm" /> La plateforme d’anglais académique des universitaires
              </p>
              <h1 id="hero-title" className="mk-display">
                Maîtrisez l’anglais académique, <em>boostez votre carrière.</em>
              </h1>
              <p className="mk-lead">
                Une plateforme complète, conçue pour les enseignants universitaires algériens qui veulent enseigner, publier et
                collaborer à l’international.
              </p>
              <div className="mk-hero-actions">
                <Link to={user ? "/tableau-de-bord" : "/profil"} className="btn btn-gold btn-lg">
                  Commencer maintenant <Icon name="arrowRight" className="icon icon-sm" />
                </Link>
                <a href="#outils" className="btn btn-on-ink btn-lg">
                  <Icon name="play" className="icon icon-sm" /> Découvrir la plateforme
                </a>
              </div>
              <p className="mk-script">From French System to Global Opportunities</p>
            </div>
            <ProductPreview />
          </div>
          <ul className="mk-facts">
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
        </section>

        {/* ---------- Spécialisations ---------- */}
        <section className="mk-section" id="specialisations" aria-labelledby="spec-title">
          <Reveal className="mk-section-head">
            <p className="overline">Formations</p>
            <h2 id="spec-title" className="mk-h2">
              Nos spécialisations
            </h2>
            <p className="mk-lead-sm">Choisissez votre domaine et accédez à un parcours sur mesure.</p>
          </Reveal>
          <div className="mk-spec-grid">
            {SPECIALTIES.map((s, i) => (
              <Reveal key={s.title} delay={i * 0.05}>
                <Link to={`/profil?domain=${s.domain}`} className={`mk-spec tone-${s.tone}`}>
                  <span className="mk-spec-index tabular">{String(i + 1).padStart(2, "0")}</span>
                  <span className="mk-spec-icon" aria-hidden="true">
                    <Icon name={s.icon} />
                  </span>
                  <strong>{s.title}</strong>
                  <p>{s.text}</p>
                  <span className="mk-spec-cta">
                    Choisir ce parcours <Icon name="arrowRight" className="icon icon-sm" />
                  </span>
                </Link>
              </Reveal>
            ))}
          </div>
        </section>

        {/* ---------- Outils IA ---------- */}
        <section className="mk-section mk-tools" id="outils" aria-labelledby="tools-title">
          <Reveal className="mk-section-head">
            <p className="overline">Outils IA</p>
            <h2 id="tools-title" className="mk-h2">
              Des outils IA pour enseigner en anglais
            </h2>
            <p className="mk-lead-sm">Un coach oral 3D et des agents spécialisés, utilisables dès aujourd’hui.</p>
          </Reveal>
          <div className="mk-tools-grid">
            {[
              { icon: "mic" as IconName, title: "Speaking 3D", text: "Entraînement oral avec dictée vocale et voix du coach." },
              { icon: "pen" as IconName, title: "Recherche & publication", text: "Abstracts, soutenance, réponses aux relecteurs." },
              { icon: "listChecks" as IconName, title: "Quiz", text: "Exercices de vocabulaire et de signposting, avec correction." },
              { icon: "presentation" as IconName, title: "Séance amphi", text: "Plan de cours, transitions, mini-évaluations." },
            ].map((t, i) => (
              <Reveal key={t.title} delay={i * 0.05} className={`mk-tool${i === 0 ? " is-featured" : ""}`}>
                <span className="mk-tool-icon" aria-hidden="true">
                  <Icon name={t.icon} />
                </span>
                <strong>{t.title}</strong>
                <p>{t.text}</p>
              </Reveal>
            ))}
          </div>
          <p className="mk-ai-note">
            <Icon name="shield" className="icon icon-sm" /> L’IA tourne sur nos serveurs : vos messages ne sont ni transmis à un
            tiers ni utilisés pour entraîner un modèle.
          </p>
        </section>

        {/* ---------- Tarifs ---------- */}
        <section className="mk-band" id="tarifs" aria-labelledby="pricing-title">
          <div className="mk-section">
            <Reveal className="mk-section-head is-center">
              <p className="overline">Tarifs</p>
              <h2 id="pricing-title" className="mk-h2">
                Nos formules d’abonnement
              </h2>
              <p className="mk-lead-sm">Choisissez la formule qui correspond à vos objectifs.</p>
            </Reveal>
            <div className="mk-pricing">
              {mainPlans.map((plan, i) => (
                <Reveal key={plan.name} delay={i * 0.06} className={`mk-plan${plan.highlight ? " is-highlight" : ""}`}>
                  <div className="mk-plan-head">
                    <strong>{plan.name}</strong>
                    {plan.tag && <span className={`pill ${plan.highlight ? "pill-gold" : ""}`}>{plan.tag}</span>}
                  </div>
                  <p className="mk-price tabular">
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
                    className={`btn btn-block ${plan.highlight ? "btn-gold" : "btn-secondary"}`}
                    onClick={() => choose(plan)}
                  >
                    {plan.cta}
                  </button>
                </Reveal>
              ))}
            </div>
            <div className="mk-extras">
              {extraPlans.map((plan) => (
                <Reveal key={plan.name} className="mk-extra">
                  <div className="mk-extra-copy">
                    <div className="mk-plan-head">
                      <strong>{plan.name}</strong>
                      {plan.tag && <span className="pill">{plan.tag}</span>}
                    </div>
                    <p className="mk-extra-features">{plan.features.join(" · ")}</p>
                  </div>
                  <p className="mk-price tabular">
                    {plan.price} {plan.unit && <small>{plan.unit}</small>}
                  </p>
                  <button type="button" className="btn btn-secondary" onClick={() => choose(plan)}>
                    {plan.cta} <Icon name="arrowRight" className="icon icon-sm" />
                  </button>
                </Reveal>
              ))}
            </div>
            <p className="mk-note">Paiement sur facture ou virement : votre formule est activée par notre équipe après confirmation.</p>
          </div>
        </section>

        {/* ---------- Pourquoi ---------- */}
        <section className="mk-section mk-why" id="pourquoi" aria-labelledby="why-title">
          <Reveal className="mk-section-head">
            <p className="overline">À propos</p>
            <h2 id="why-title" className="mk-h2">
              Pourquoi choisir TeachInEnglish ?
            </h2>
            <p className="mk-lead-sm">Une approche innovante et adaptée à vos besoins.</p>
          </Reveal>
          <div className="mk-why-grid">
            {WHY.map((w, i) => (
              <Reveal key={w.title} delay={i * 0.05} className="mk-why-item">
                <span className="mk-why-icon" aria-hidden="true">
                  <Icon name={w.icon} />
                </span>
                <strong>{w.title}</strong>
                <p>{w.text}</p>
              </Reveal>
            ))}
          </div>
        </section>

        {/* ---------- Appel final ---------- */}
        <section className="mk-final" aria-labelledby="final-title">
          <Reveal className="mk-final-inner">
            <h2 id="final-title" className="mk-h2">
              Prêt à enseigner en anglais avec assurance ?
            </h2>
            <p>Commencez par le test de positionnement : 6 minutes pour connaître votre niveau et obtenir votre parcours.</p>
            <div className="mk-hero-actions">
              <Link to={user ? "/tableau-de-bord" : "/profil"} className="btn btn-gold btn-lg">
                Passer le test gratuit <Icon name="arrowRight" className="icon icon-sm" />
              </Link>
              <a href="#contact" className="btn btn-on-ink btn-lg">
                Demander un devis université
              </a>
            </div>
          </Reveal>
        </section>

        <ContactSection topic={topic} setTopic={setTopic} />
      </main>

      <footer className="mk-footer">
        <div className="mk-footer-inner">
          <div>
            <BrandLink dark />
            <p className="mk-footer-text">L’anglais académique pour les universités algériennes.</p>
          </div>
          <nav aria-label="Liens rapides">
            <strong>Liens rapides</strong>
            <a href="#top">Accueil</a>
            <a href="#specialisations">Formations</a>
            <a href="#outils">Outils IA</a>
            <a href="#tarifs">Tarifs</a>
          </nav>
          <nav aria-label="Plateforme">
            <strong>Plateforme</strong>
            <Link to="/profil">Test de niveau</Link>
            <Link to="/bibliotheque">Bibliothèque terminologique</Link>
            <a href="#contact">Contact</a>
          </nav>
        </div>
        <div className="mk-footer-bottom">
          <span>© {new Date().getFullYear()} TeachInEnglish. Tous droits réservés.</span>
          <Link to="/confidentialite">Politique de confidentialité</Link>
        </div>
      </footer>
    </div>
  );
}
