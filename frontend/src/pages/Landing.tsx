import { Link } from "react-router-dom";
import { Icon } from "../components/Icon";
import { SiteNav } from "../components/SiteNav";
import { resumeRoute } from "../lib/profile";
import { useApp } from "../state/AppContext";

const PILLARS = [
  { title: "Amphi", text: "Signposting, diapositives, tableau : structurer un cours magistral en anglais." },
  { title: "Vocabulaire", text: "Les termes exacts de votre discipline, avec équivalents FR ↔ EN." },
  { title: "Interaction", text: "Répondre aux questions, relancer un débat, recadrer un échange." },
  { title: "Recherche", text: "Abstract, soutenance, conférence et réponse aux relecteurs." },
];

const STEPS = [
  { title: "Profil", text: "Professeur, chercheur ou doctorant, et votre discipline." },
  { title: "Diagnostic", text: "12 questions adaptatives (~6 min) sur 4 compétences." },
  { title: "Feuille de route", text: "Niveau CECRL indicatif, forces, lacunes et modules conseillés." },
  { title: "Formation", text: "12 agents IA, coach oral 3D, glossaires de discipline." },
];

export function LandingPage() {
  const { profile, catalog } = useApp();
  const resume = profile ? resumeRoute(profile) : null;

  return (
    <div className="page">
      <SiteNav />
      <main id="main" className="landing">
        <section className="hero rise">
          <p className="eyebrow">
            <Icon name="sparkle" className="icon icon-sm" /> Anglais pédagogique & universitaire — pas l’anglais généraliste
          </p>
          <h1>
            Enseignez et publiez <span className="gradient-text">en anglais</span>, avec précision.
          </h1>
          <p className="hero-lead">
            Pour les enseignants-chercheurs, professeurs d’université et doctorants algériens qui passent du français ou de
            l’arabe vers l’anglais : amphi, TD/TP, soutenance et articles peer-reviewed.
          </p>
          <div className="cta-row">
            {resume && resume !== "/" ? (
              <>
                <Link to={resume} className="btn btn-primary btn-lg">
                  Reprendre mon parcours <Icon name="arrowRight" />
                </Link>
                <Link to="/profil" className="btn btn-ghost btn-lg">
                  Modifier mon profil
                </Link>
              </>
            ) : (
              <>
                <Link to="/profil" className="btn btn-primary btn-lg">
                  Commencer le parcours <Icon name="arrowRight" />
                </Link>
                <a href="#disciplines" className="btn btn-ghost btn-lg">
                  Voir les disciplines
                </a>
              </>
            )}
          </div>
        </section>

        <section className="pillars" aria-label="Ce que vous travaillez">
          {PILLARS.map((pillar, i) => (
            <article key={pillar.title} className="pillar glass rise" style={{ animationDelay: `${80 * i}ms` }}>
              <strong>{pillar.title}</strong>
              <p>{pillar.text}</p>
            </article>
          ))}
        </section>

        <section className="landing-section" id="disciplines">
          <h2>Disciplines couvertes</h2>
          <p className="muted">Exemples, glossaires et exercices adaptés à votre spécialité.</p>
          <ul className="discipline-grid">
            {(catalog.domains.length ? catalog.domains.map((d) => d.label) : ["Pédagogie / amphi", "Physique", "Médecine", "Génie", "Économie", "Biologie", "Informatique", "NLP"]).map(
              (label) => (
                <li key={label} className="glass">
                  {label}
                </li>
              )
            )}
          </ul>
        </section>

        <section className="landing-section">
          <h2>Un parcours en 4 étapes</h2>
          <ol className="steps">
            {STEPS.map((step, i) => (
              <li key={step.title} className="step glass">
                <span className="step-index">{i + 1}</span>
                <div>
                  <strong>{step.title}</strong>
                  <p className="muted">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <footer className="site-footer muted">
          TeachInEnglish · IA locale (Ollama) — les réponses générées peuvent contenir des erreurs : vérifiez les termes
          critiques.
        </footer>
      </main>
    </div>
  );
}
