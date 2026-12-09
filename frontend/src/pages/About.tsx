/**
 * À propos : la startup, née au département d’anglais de l’Université Larbi Ben M’hidi d’Oum El Bouaghi.
 * Titre en dégradé, paragraphe révélé lettre par lettre au défilement, problème / solution, équipe.
 */
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from "framer-motion";
import { useRef, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { BrandLink } from "../components/AppShell";
import { Icon, type IconName } from "../components/Icon";
import { LangSwitch } from "../components/LangSwitch";
import { tr, useLang } from "../i18n";
import "../styles/about.css";

const EASE = [0.25, 0.1, 0.25, 1] as const;

function FadeIn({
  children,
  delay = 0,
  duration = 0.7,
  x = 0,
  y = 30,
  className,
  style,
}: {
  children: ReactNode;
  delay?: number;
  duration?: number;
  x?: number;
  y?: number;
  className?: string;
  style?: CSSProperties;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      style={style}
      initial={reduce ? false : { opacity: 0, x, y }}
      whileInView={{ opacity: 1, x: 0, y: 0 }}
      viewport={{ once: true, margin: "50px", amount: 0 }}
      transition={{ delay, duration, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

function Char({ char, index, total, progress }: { char: string; index: number; total: number; progress: MotionValue<number> }) {
  const at = index / total;
  const opacity = useTransform(progress, [Math.max(0, at - 0.1), Math.min(1, at + 0.05)], [0.2, 1]);
  const shown = char === " " ? " " : char;
  return (
    <span className="ab-char">
      <span className="ab-char-ghost">{shown}</span>
      <motion.span className="ab-char-live" style={{ opacity }}>
        {shown}
      </motion.span>
    </span>
  );
}

/** Paragraphe qui s’éclaire de gauche à droite pendant le défilement. */
function ScrollReveal({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.8", "end 0.2"] });
  if (reduce) return <p className="ab-reveal">{text}</p>;
  const words = text.split(" ");
  const total = text.length;
  let index = 0;
  return (
    <p className="ab-reveal" ref={ref} aria-label={text}>
      {words.map((word, w) => {
        const start = index;
        index += word.length + 1;
        return (
          <span className="ab-word" key={w} aria-hidden="true">
            {[...word].map((c, i) => (
              <Char key={i} char={c} index={start + i} total={total} progress={scrollYProgress} />
            ))}
            {w < words.length - 1 && <Char char=" " index={start + word.length} total={total} progress={scrollYProgress} />}
          </span>
        );
      })}
    </p>
  );
}

const CORNERS: { icon: IconName; className: string; delay: number; x: number }[] = [
  { icon: "grad", className: "ab-corner is-tl", delay: 0.1, x: -80 },
  { icon: "bookOpen", className: "ab-corner is-bl", delay: 0.25, x: -80 },
  { icon: "globe", className: "ab-corner is-tr", delay: 0.15, x: 80 },
  { icon: "presentation", className: "ab-corner is-br", delay: 0.3, x: 80 },
];

const PROBLEMS = [
  "L’université algérienne passe progressivement à l’anglais, alors que la plupart des enseignants ont été formés en français.",
  "Les formations d’anglais existantes sont générales : elles ignorent la terminologie de chaque discipline.",
  "Parler devant un amphi, rédiger un article ou répondre aux relecteurs en anglais reste une source de stress.",
  "Les enseignants manquent de temps pour suivre des cours en présentiel.",
];

const SOLUTIONS: { icon: IconName; title: string; text: string }[] = [
  { icon: "target", title: "Test de niveau adaptatif", text: "Un niveau CECRL indicatif et une feuille de route personnalisée." },
  { icon: "sparkle", title: "6 agents IA spécialisés", text: "Explication, séance d’amphi, simulateur d’enseignement, recherche, quiz et oral." },
  { icon: "library", title: "Terminologie par discipline", text: "Une bibliothèque FR ↔ EN de A à Z, avec définitions en anglais." },
  { icon: "play", title: "Cours et conférences en ligne", text: "Visio intégrée : cours pour les étudiants, conférences entre professeurs." },
  { icon: "building", title: "Espaces universités", text: "Licences, glossaire propre à l’établissement et suivi des membres." },
];

const STUDENTS = [
  { name: "Amira Badri", phone: "0770665270", display: "0770 66 52 70" },
  { name: "Roudaina Hadjab", phone: "0657586385", display: "0657 58 63 85" },
];

const SUPERVISORS = ["Karim Ayadi", "Khalil Chergui", "Sofian Zaidi"];

export function AboutPage() {
  useLang();
  return (
    <div className="about-page">
      <header className="ab-top">
        <BrandLink dark />
        <div className="ab-top-actions">
          <LangSwitch dark />
          <Link to="/" className="btn btn-sm ab-back">
            <Icon name="arrowLeft" className="icon icon-sm" /> Accueil
          </Link>
        </div>
      </header>

      <main id="main">
        <section className="ab-hero" aria-labelledby="ab-title">
          {CORNERS.map((c) => (
            <FadeIn key={c.icon} className={c.className} delay={c.delay} x={c.x} y={0} duration={0.9}>
              <span className="ab-corner-tile" aria-hidden="true">
                <Icon name={c.icon} />
              </span>
            </FadeIn>
          ))}

          <div className="ab-center">
            <div className="ab-group">
              <FadeIn delay={0} y={40}>
                <p className="ab-eyebrow">Réalisé par SolvarynLabs · Université d’Oum El Bouaghi</p>
                <h1 className="ab-heading" id="ab-title">
                  À propos
                </h1>
              </FadeIn>
              <ScrollReveal
                text={tr(
                  "TeachInEnglish est une startup algérienne née au département d’anglais de l’Université Larbi Ben M’hidi d’Oum El Bouaghi. Notre mission : aider les enseignants universitaires à enseigner, publier et collaborer en anglais, avec des outils pensés pour leur discipline. Construisons ensemble l’université de demain !"
                )}
              />
            </div>
            <FadeIn delay={0.3} y={20}>
              <a href="#equipe" className="ab-button">
                Découvrir l’équipe
              </a>
            </FadeIn>
          </div>
        </section>

        <section className="ab-section" aria-labelledby="ab-problem">
          <div className="ab-split">
            <FadeIn className="ab-card is-problem">
              <p className="ab-kicker">Le problème</p>
              <h2 id="ab-problem">Enseigner en anglais, sans y avoir été préparé</h2>
              <ul className="ab-list">
                {PROBLEMS.map((p) => (
                  <li key={p}>
                    <Icon name="x" className="icon icon-sm" /> {p}
                  </li>
                ))}
              </ul>
            </FadeIn>
            <FadeIn className="ab-card is-solution" delay={0.15}>
              <p className="ab-kicker">Notre solution</p>
              <h2>Une plateforme d’anglais académique, discipline par discipline</h2>
              <ul className="ab-solutions">
                {SOLUTIONS.map((s) => (
                  <li key={s.title}>
                    <span className="ab-sol-icon">
                      <Icon name={s.icon} className="icon icon-sm" />
                    </span>
                    <span>
                      <strong>{s.title}</strong>
                      <small>{s.text}</small>
                    </span>
                  </li>
                ))}
              </ul>
            </FadeIn>
          </div>
        </section>

        <section className="ab-section" id="equipe" aria-labelledby="ab-team">
          <FadeIn className="ab-campus">
            <img
              src="/static/img/campus/universite-oum-el-bouaghi.jpg"
              alt="Entrée de l’Université Larbi Ben M’hidi d’Oum El Bouaghi"
              loading="lazy"
              decoding="async"
            />
            <span className="ab-campus-caption">
              <Icon name="building" className="icon icon-sm" /> Université Larbi Ben M’hidi · Oum El Bouaghi
            </span>
          </FadeIn>
          <FadeIn>
            <p className="ab-kicker is-center">L’équipe</p>
            <h2 className="ab-section-title" id="ab-team">
              Réalisé par SolvarynLabs
            </h2>
            <p className="ab-section-lead">
              À l’Université Larbi Ben M’hidi d’Oum El Bouaghi · Département d’anglais · Spécialité anglais, Master 2 Didactique des langues étrangères
            </p>
          </FadeIn>
          <div className="ab-team">
            {STUDENTS.map((s, i) => (
              <FadeIn key={s.name} className="ab-person" delay={0.1 * i}>
                <span className="ab-avatar" aria-hidden="true">
                  {s.name
                    .split(" ")
                    .map((w) => w[0])
                    .join("")}
                </span>
                <strong>{s.name}</strong>
                <small>Fondatrice · Master 2 Didactique des langues étrangères</small>
                <a href={`tel:${s.phone}`} className="ab-phone">
                  <Icon name="chat" className="icon icon-sm" /> {s.display}
                </a>
              </FadeIn>
            ))}
          </div>
          <FadeIn className="ab-supervisors" delay={0.2}>
            <p className="ab-kicker is-center">Encadrement</p>
            <ul>
              {SUPERVISORS.map((n) => (
                <li key={n}>
                  <Icon name="award" className="icon icon-sm" /> {n}
                </li>
              ))}
            </ul>
          </FadeIn>
          <FadeIn className="ab-cta" delay={0.2}>
            <Link to="/#contact" className="ab-button">
              Nous contacter
            </Link>
          </FadeIn>
        </section>
      </main>

      <footer className="ab-footer">
        <span>© {new Date().getFullYear()} TeachInEnglish · {"Réalisé par SolvarynLabs · Oum El Bouaghi, Algérie"}</span>
        <Link to="/confidentialite">Politique de confidentialité</Link>
      </footer>
    </div>
  );
}
