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

/** Carte d'une fondatrice : entrée en 3D, avatar qui « pop » avec un halo tournant, léger flottement. */
function TeamCard({ index, name, phone, display }: { index: number; name: string; phone: string; display: string }) {
  const reduce = useReducedMotion();
  const initials = name
    .split(" ")
    .map((w) => w[0])
    .join("");
  const base = 0.15 + 0.25 * index;
  const item = (delay: number) => ({
    initial: reduce ? false : { opacity: 0, y: 14 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.4 },
    transition: { delay: base + delay, duration: 0.5, ease: EASE },
  });
  return (
    <motion.div
      className="ab-person-wrap"
      initial={reduce ? false : { opacity: 0, y: 60, rotateX: 35, scale: 0.92 }}
      whileInView={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ delay: base, duration: 0.9, ease: EASE }}
    >
      <motion.div
        className="ab-person"
        animate={reduce ? undefined : { y: [0, -6, 0] }}
        transition={{ duration: 5 + index, repeat: Infinity, ease: "easeInOut", delay: 1.2 + index * 0.6 }}
        whileHover={reduce ? undefined : { y: -10, scale: 1.03, transition: { type: "spring", stiffness: 300, damping: 18 } }}
      >
        <motion.span
          className="ab-avatar-ring"
          aria-hidden="true"
          initial={reduce ? false : { scale: 0, rotate: -120 }}
          whileInView={{ scale: 1, rotate: 0 }}
          viewport={{ once: true }}
          transition={{ delay: base + 0.35, type: "spring", stiffness: 220, damping: 14 }}
        >
          <span className="ab-avatar">{initials}</span>
        </motion.span>
        <motion.strong {...item(0.55)}>{name}</motion.strong>
        <motion.small {...item(0.7)}>Fondatrice · Master 2 Didactique des langues étrangères</motion.small>
        <motion.a href={`tel:${phone}`} className="ab-phone" {...item(0.85)} whileHover={reduce ? undefined : { scale: 1.06 }}>
          <Icon name="chat" className="icon icon-sm" /> {display}
        </motion.a>
      </motion.div>
    </motion.div>
  );
}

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
  const reduceMotion = useReducedMotion();
  return (
    <div className="about-page">
      <header className="ab-top">
        <BrandLink dark />
        <div className="ab-top-actions">
          <LangSwitch dark />
          <Link to="/" className="btn btn-sm ab-back" aria-label="Accueil">
            <Icon name="arrowLeft" className="icon icon-sm" /> <span className="ab-back-label">Accueil</span>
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
            <h2 className="ab-section-title" id="ab-team">
              L’équipe
            </h2>
            <p className="ab-section-lead">
              À l’Université Larbi Ben M’hidi d’Oum El Bouaghi · Département d’anglais · Spécialité anglais, Master 2 Didactique des langues étrangères
            </p>
          </FadeIn>
          <div className="ab-team">
            {STUDENTS.map((s, i) => (
              <TeamCard key={s.name} index={i} name={s.name} phone={s.phone} display={s.display} />
            ))}
          </div>
          <FadeIn className="ab-supervisors" delay={0.2}>
            <p className="ab-kicker is-center">Encadrement</p>
            <ul>
              {SUPERVISORS.map((n, i) => (
                <motion.li
                  key={n}
                  initial={reduceMotion ? false : { opacity: 0, y: 16, scale: 0.9 }}
                  whileInView={{ opacity: 1, y: 0, scale: 1 }}
                  viewport={{ once: true, amount: 0.5 }}
                  transition={{ delay: 0.5 + 0.12 * i, type: "spring", stiffness: 260, damping: 20 }}
                  whileHover={reduceMotion ? undefined : { y: -3 }}
                >
                  <Icon name="award" className="icon icon-sm" /> {n}
                </motion.li>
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
