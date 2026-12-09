import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { BrandLink } from "../components/AppShell";
import { AgentIcon, Icon, type IconName } from "../components/Icon";
import { AGENT_THEMES } from "../data/agentThemes";
import { LangSwitch } from "../components/LangSwitch";
import { CAMPUS_SLIDES, SlideFoot, Slideshow, useTicker } from "../components/Slideshow";
import { api } from "../lib/api";
import { useApp } from "../state/AppContext";
import { useAiProvider } from "./Privacy";
import { KeychainStage, MotionLoader, MotionTicker, TimelineStatement } from "../landing/Showcase";

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  { icon: "grad", title: "Parcours par discipline", text: "8 spécialités universitaires" },
  { icon: "sparkle", title: "6 agents IA", text: "explication, simulation de cours, quiz…" },
  { icon: "target", title: "Test adaptatif", text: "niveau CECRL indicatif" },
  { icon: "building", title: "Espaces universités", text: "membres, glossaire, suivi" },
];

const HERO_GOALS = ["enseigner en amphi", "publier dans des revues internationales", "présenter en conférence", "encadrer vos doctorants"];

const LANDING_TOOLS = [
  { id: "speaking", name: "Speaking 3D", text: "Entraînement oral avec un avatar 3D, dictée vocale et voix du coach." },
  { id: "expliquer", name: "Expliquer", text: "Grammaire, terminologie de discipline, faux amis et traductions, avec exemples." },
  { id: "enseignant", name: "Séance amphi", text: "Plan de cours minuté, formules de transition et mini-évaluation." },
  { id: "simulateur", name: "Simulateur d’enseignement", text: "Un étudiant virtuel vous questionne ; votre réponse est notée sur six critères." },
  { id: "recherche", name: "Recherche & publication", text: "Abstract, article, réponse aux relecteurs, soutenance et conférence." },
  { id: "quiz", name: "Quiz", text: "QCM, textes à trous et traduction, corrigés question par question." },
];

/* Photo de la section contact : l’Université Larbi Ben M’hidi d’Oum El Bouaghi, berceau du projet.
   Tant que le fichier n’est pas déposé dans static/img/campus/, la photo de Béjaïa reste affichée. */
const CONTACT_PHOTOS = [
  { src: "/static/img/campus/universite-oum-el-bouaghi.jpg", credit: "Université Larbi Ben M’hidi · Oum El Bouaghi", focus: "center 55%" },
  { src: "/static/img/campus/universite-bejaia.jpg", credit: "Université de Béjaïa · Photo : Vermondo · CC BY-SA 3.0", focus: "center" },
];

const NAV_LINKS = [
  { href: "#top", label: "Accueil" },
  { href: "#specialisations", label: "Formations" },
  { href: "#outils", label: "Outils IA" },
  { href: "#tarifs", label: "Tarifs" },
  { href: "/a-propos", label: "À propos" },
  { href: "#contact", label: "Contact" },
];

const SPECIALTIES: { icon: IconName; title: string; text: string; domain: string; tone: string; photo: string }[] = [
  { icon: "stetho", title: "Médecine & Santé", text: "Terminologie médicale, communication avec les patients, publications scientifiques…", domain: "medecine", tone: "blue", photo: "/static/img/cours/medical-english.jpg" },
  { icon: "cog", title: "Ingénierie & Technologie", text: "Vocabulaire technique, présentations, informatique, recherche et innovation…", domain: "genie", tone: "green", photo: "/static/img/cours/engineering-computing-english.jpg" },
  { icon: "flask", title: "Sciences & Recherche", text: "Physique, biologie, rédaction académique, conférences internationales…", domain: "physique", tone: "purple", photo: "/static/img/cours/teaching-science.jpg" },
  { icon: "book", title: "Sciences sociales & Humanités", text: "Économie, pédagogie, communication, rédaction et publications…", domain: "economie", tone: "orange", photo: "/static/img/cours/economics-social-sciences.jpg" },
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
};

const PLANS: Plan[] = [
  {
    name: "Free",
    tag: "Découverte",
    price: "0 DZD",
    unit: "/ mois",
    features: ["Test de niveau adaptatif", "Glossaires par discipline", "6 agents IA — 30 messages / jour"],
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
    name: "Contrats universités",
    tag: "Licences en volume",
    price: "Sur devis",
    unit: "100, 200 ou 500 enseignants",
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

/** Ajoute la classe « is-visible » quand l’élément arrive à l’écran (une seule fois). */
function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) {
      el.classList.add("is-visible");
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          el.classList.add("is-visible");
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return ref;
}

function ContactSection({ topic, setTopic }: { topic: string; setTopic: (t: string) => void }) {
  const [state, setState] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const revealRef = useReveal<HTMLElement>();
  const [contactPhoto, setContactPhoto] = useState(CONTACT_PHOTOS[0]);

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
    <section className="mk-section lp-contact" id="contact" aria-labelledby="contact-title" ref={revealRef}>
      <div className="lp-contact-intro">
        <img
          src={contactPhoto.src}
          style={{ objectPosition: contactPhoto.focus }}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setContactPhoto(CONTACT_PHOTOS[1])}
        />
        <div className="lp-contact-copy">
          <span className="lp-contact-kicker">
            <Icon name="mail" className="icon icon-sm" /> Parlons de votre projet
          </span>
          <h2 id="contact-title">Contact & devis</h2>
          <p>
            Abonnement Premium, licences pour votre université ou séance individuelle : écrivez-nous, nous vous répondons par
            e-mail.
          </p>
          <ul className="lp-contact-points">
            <li>
              <Icon name="building" className="icon icon-sm" />
              <span>
                <strong>Universités</strong>
                <small>Licences en volume, espace et glossaire dédiés</small>
              </span>
            </li>
            <li>
              <Icon name="rocket" className="icon icon-sm" />
              <span>
                <strong>Abonnement Premium</strong>
                <small>300 messages IA par jour, suivi de progression détaillé</small>
              </span>
            </li>
            <li>
              <Icon name="users" className="icon icon-sm" />
              <span>
                <strong>Séance individuelle</strong>
                <small>Séance 1-to-1 avec un expert : cours ou soutenance</small>
              </span>
            </li>
          </ul>
        </div>
        <span className="photo-credit">{contactPhoto.credit}</span>
      </div>
      <form className="form lp-contact-form" onSubmit={submit}>
        <div className="lp-contact-form-head">
          <strong>Écrivez-nous</strong>
          <small>Tous les champs sont obligatoires, sauf l’établissement.</small>
        </div>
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
              <option value="seance">Séance individuelle</option>
              <option value="autre">Autre demande</option>
            </select>
          </label>
        </div>
        <label className="field">
          Message
          <textarea className="textarea" name="message" required minLength={10} maxLength={4000} rows={4} />
        </label>
        <button type="submit" className="btn btn-primary lp-send" disabled={busy}>
          {busy ? <span className="spinner" aria-hidden="true" /> : null}
          {busy ? "Envoi…" : "Envoyer le message"} <Icon name="send" className="icon icon-sm" />
        </button>
        {state && (
          <p className={state.ok ? "notice notice-ok lp-contact-result" : "form-error lp-contact-result"} role="status">
            {state.ok && <Icon name="check" className="icon icon-sm" />} {state.text}
          </p>
        )}
      </form>
    </section>
  );
}

export function LandingPage() {
  const { user, openAccount } = useApp();
  const [topic, setTopic] = useState("premium");
  const [menuOpen, setMenuOpen] = useState(false);
  const slide = useTicker(CAMPUS_SLIDES.length, 7000);
  const [motionReady, setMotionReady] = useState(false);
  const [current, setCurrent] = useState("#top");
  useEffect(() => {
    const ids = NAV_LINKS.filter((l) => l.href.startsWith("#")).map((l) => l.href.slice(1));
    const onScroll = () => {
      let found = "#top";
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 120) found = `#${id}`;
      }
      setCurrent(found);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const goal = useTicker(HERO_GOALS.length, 3000);
  const toolsRef = useReveal<HTMLDivElement>();
  const aiProvider = useAiProvider();
  // Quand l’IA est fournie par un prestataire externe (Groq…), on ne promet pas « sans fournisseur tiers ».
  const why = aiProvider?.external
    ? WHY.map((w) =>
        w.icon === "shield"
          ? { ...w, text: "Pensée pour les enseignants et les universités algériennes, avec un contenu adapté à chaque discipline." }
          : w
      )
    : WHY;

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [menuOpen]);

  function account(tab: "login" | "register") {
    setMenuOpen(false);
    openAccount(tab);
  }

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
      <header className={`mk-nav${menuOpen ? " is-open" : ""}`}>
        <div className="mk-nav-inner">
          <BrandLink dark />
          <nav className="mk-links" aria-label="Navigation principale">
            {NAV_LINKS.map((l) =>
              l.href.startsWith("/") ? (
                <Link key={l.href} to={l.href}>
                  {l.label}
                </Link>
              ) : (
                <a key={l.href} href={l.href} className={current === l.href ? "is-current" : undefined}>
                  {l.label}
                </a>
              )
            )}
          </nav>
          <div className="mk-actions">
            <span className="mk-only-wide">
              <LangSwitch dark />
            </span>
            {user ? (
              <Link to="/tableau-de-bord" className="btn btn-primary btn-sm">
                Mon tableau de bord
              </Link>
            ) : (
              <>
                <button type="button" className="btn btn-sm mk-btn-outline" onClick={() => account("login")}>
                  Se connecter
                </button>
                <button type="button" className="btn btn-primary btn-sm mk-only-wide" onClick={() => account("register")}>
                  S’inscrire
                </button>
              </>
            )}
            <button
              type="button"
              className="mk-burger"
              aria-expanded={menuOpen}
              aria-controls="mk-mobile-menu"
              onClick={() => setMenuOpen((o) => !o)}
            >
              <Icon name={menuOpen ? "x" : "menu"} label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"} />
            </button>
          </div>
        </div>
        {menuOpen && (
          <div className="mk-mobile-menu" id="mk-mobile-menu">
            <nav aria-label="Navigation principale (mobile)">
              {NAV_LINKS.map((l) =>
                l.href.startsWith("/") ? (
                  <Link key={l.href} to={l.href} onClick={() => setMenuOpen(false)}>
                    {l.label} <Icon name="chevronRight" className="icon icon-sm" />
                  </Link>
                ) : (
                  <a key={l.href} href={l.href} onClick={() => setMenuOpen(false)}>
                    {l.label} <Icon name="chevronRight" className="icon icon-sm" />
                  </a>
                )
              )}
            </nav>
            <div className="mk-mobile-foot">
              <LangSwitch dark />
              {!user && (
                <button type="button" className="btn btn-primary" onClick={() => account("register")}>
                  Créer un compte gratuit
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      <MotionLoader ready={motionReady} />
      <main id="main">
        <section className="lp-hero" id="top">
          <Slideshow slides={CAMPUS_SLIDES} active={slide} />
          <span className="lp-hero-shade" aria-hidden="true" />
          <div className="lp-hero-inner">
            <div className="lp-hero-copy">
              <h1>
                Maîtrisez l’anglais académique, <span className="hero2-shine">boostez votre carrière</span>
              </h1>
              <p className="lp-goal">
                Formez-vous pour{" "}
                <span className="hero2-goal-word" key={goal}>
                  {HERO_GOALS[goal]}
                </span>
              </p>
              <p className="lp-lead">
                Une plateforme complète, conçue pour les enseignants universitaires algériens qui veulent enseigner, publier et
                collaborer à l’international.
              </p>
              <div className="lp-cta">
                <Link to={user ? "/tableau-de-bord" : "/profil"} className="btn btn-lg hero2-primary">
                  Commencer maintenant <Icon name="arrowRight" className="icon icon-sm" />
                </Link>
                <a href="#outils" className="btn btn-lg hero2-ghost">
                  <Icon name="play" className="icon icon-sm" /> Découvrir la plateforme
                </a>
              </div>
            </div>
            <div className="lp-hero-side">
              <p className="mk-script lp-script">
                From French System
                <br />
                to Global Opportunities
              </p>
              <ul className="lp-features">
                {FEATURES.map((f, i) => (
                  <li key={f.title} style={{ animationDelay: `${-i * 1.5}s` }}>
                    <Icon name={f.icon} className="icon icon-sm" />
                    <span>
                      <strong>{f.title}</strong>
                      <small>{f.text}</small>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <SlideFoot slides={CAMPUS_SLIDES} active={slide} />
        </section>

        <section className="lm-section" aria-label="Vos outils en mouvement">
          <KeychainStage onReady={() => setMotionReady(true)} />
          <MotionTicker />
        </section>

        <TimelineStatement />

        <section className="mk-section" id="specialisations" aria-labelledby="spec-title">
          <div className="mk-section-head">
            <div>
              <h2 id="spec-title">Nos spécialisations</h2>
              <p className="muted">Choisissez votre domaine et accédez à un parcours sur mesure.</p>
            </div>
          </div>
          <div className="mk-spec-grid">
            {SPECIALTIES.map((s) => (
              <Link key={s.title} to={`/profil?domain=${s.domain}`} className={`mk-spec tone-${s.tone}`}>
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
              <h2 id="tools-title">Des outils IA pour enseigner en anglais</h2>
              <p className="muted">Six agents spécialisés et un coach oral 3D, adaptés à votre discipline et utilisables dès aujourd’hui.</p>
            </div>
          </div>
          <div className="lp-tools" ref={toolsRef}>
            {LANDING_TOOLS.map((t, i) => {
              const theme = AGENT_THEMES[t.id];
              return (
                <Link
                  key={t.id}
                  to={`/formation?agent=${t.id}`}
                  className="lp-tool"
                  style={{ "--agent": theme.accent, "--agent-soft": theme.soft, "--i": i } as CSSProperties}
                >
                  <span className="lp-tool-photo">
                    <img src={theme.photo} alt="" loading="lazy" decoding="async" />
                    <span className="lp-tool-kicker">{theme.kicker}</span>
                  </span>
                  <span className="lp-tool-body">
                    <span className="lp-tool-icon">
                      <AgentIcon id={t.id} />
                    </span>
                    <strong>{t.name}</strong>
                    <span className="lp-tool-text">{t.text}</span>
                    <span className="lp-tool-cta">
                      Essayer <Icon name="arrowRight" className="icon icon-sm" />
                    </span>
                  </span>
                </Link>
              );
            })}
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
          {why.map((w) => (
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
            <p className="mk-footer-text">L’anglais académique pour les universités algériennes.</p>
          </div>
          <div>
            <strong>Liens rapides</strong>
            <a href="#top">Accueil</a>
            <a href="#specialisations">Formations</a>
            <a href="#outils">Outils IA</a>
            <a href="#tarifs">Tarifs</a>
          </div>
          <div>
            <strong>Plateforme</strong>
            <Link to="/profil">Test de niveau</Link>
            <Link to="/bibliotheque">Bibliothèque terminologique</Link>
            <a href="#contact">Contact</a>
            <Link to="/a-propos">À propos</Link>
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
