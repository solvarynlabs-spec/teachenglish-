import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "./Icon";

/**
 * Bandeau d’accueil du tableau de bord : diaporama de photos d’universités algériennes (zoom lent et fondu),
 * accroche animée et indicateurs flottants. Les animations s’arrêtent si l’utilisateur réduit les mouvements.
 */
const SLIDES = [
  { src: "/static/img/campus/amphi-medea.jpg", place: "Université de Médéa", credit: "Vikoula5 · CC BY-SA 3.0" },
  { src: "/static/img/campus/universite-alger.jpg", place: "Université d’Alger", credit: "Cherif Meriam · CC BY-SA 4.0" },
  { src: "/static/img/campus/usthb.jpg", place: "USTHB, Bab Ezzouar", credit: "K1saïd2005 · CC BY-SA 3.0" },
];

const GOALS = ["enseigner en amphi", "publier vos recherches", "présenter en conférence", "animer vos TD"];

function useTicker(length: number, ms: number) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % length), ms);
    return () => window.clearInterval(timer);
  }, [length, ms]);
  return index;
}

export function DashHero({
  name,
  discipline,
  level,
  score,
  lessons,
  streak,
}: {
  name: string;
  discipline: string;
  level?: string;
  score?: number;
  lessons?: { done: number; total: number };
  streak?: number;
}) {
  const slide = useTicker(SLIDES.length, 7000);
  const goal = useTicker(GOALS.length, 2800);

  return (
    <section className="hero2" aria-label="Accueil">
      <div className="hero2-slides" aria-hidden="true">
        {SLIDES.map((s, i) => (
          <img key={s.src} src={s.src} alt="" className={i === slide ? "is-active" : undefined} decoding="async" />
        ))}
      </div>
      <span className="hero2-shade" aria-hidden="true" />

      <div className="hero2-copy">
        <p className="hero2-hello">
          <span className="hero2-wave" aria-hidden="true">
            👋
          </span>{" "}
          Bonjour {name || "et bienvenue"}
        </p>
        <h1>
          Votre parcours en <span className="hero2-shine">anglais académique</span> continue ici.
        </h1>
        <p className="hero2-goal">
          Aujourd’hui, entraînez-vous pour{" "}
          <span className="hero2-goal-word" key={goal}>
            {GOALS[goal]}
          </span>
        </p>
        <div className="hero2-actions">
          <Link to="/feuille-de-route" className="btn hero2-primary">
            Continuer mon parcours <Icon name="arrowRight" className="icon icon-sm" />
          </Link>
          <Link to="/profil" className="btn hero2-ghost">
            <Icon name="grad" className="icon icon-sm" /> {discipline}
          </Link>
        </div>
      </div>

      <ul className="hero2-chips" aria-label="Résumé">
        <li style={{ animationDelay: "0s" }}>
          <Icon name="gauge" className="icon icon-sm" />
          <span>
            <small>Niveau</small>
            <strong>{level ?? "À mesurer"}</strong>
          </span>
          {score !== undefined && <em>{score} %</em>}
        </li>
        <li style={{ animationDelay: "-2s" }}>
          <Icon name="bookOpen" className="icon icon-sm" />
          <span>
            <small>Leçons</small>
            <strong>{lessons ? `${lessons.done} / ${lessons.total}` : "—"}</strong>
          </span>
        </li>
        <li style={{ animationDelay: "-4s" }}>
          <Icon name="flame" className="icon icon-sm" />
          <span>
            <small>Série</small>
            <strong>{streak !== undefined ? `${streak} jour(s)` : "—"}</strong>
          </span>
        </li>
      </ul>

      <div className="hero2-foot">
        <span className="hero2-dots" aria-hidden="true">
          {SLIDES.map((s, i) => (
            <i key={s.src} className={i === slide ? "is-active" : undefined} />
          ))}
        </span>
        <span className="hero2-credit">
          {SLIDES[slide].place} · Photo : {SLIDES[slide].credit}
        </span>
      </div>
    </section>
  );
}
