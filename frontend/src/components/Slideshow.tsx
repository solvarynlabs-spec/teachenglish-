import { useEffect, useState } from "react";

/** Diaporama de photos (zoom lent + fondu) partagé par les bandeaux du site et du tableau de bord. */
export type Slide = { src: string; place: string; credit: string };

export const CAMPUS_SLIDES: Slide[] = [
  { src: "/static/img/campus/universite-oum-el-bouaghi.jpg", place: "Université Larbi Ben M’hidi, Oum El Bouaghi", credit: "" },
  { src: "/static/img/campus/universite-alger.jpg", place: "Université d’Alger", credit: "Cherif Meriam · CC BY-SA 4.0" },
  { src: "/static/img/campus/usthb.jpg", place: "USTHB, Bab Ezzouar", credit: "K1saïd2005 · CC BY-SA 3.0" },
  { src: "/static/img/campus/universite-tlemcen.jpg", place: "Université de Tlemcen", credit: "Riad Salih · CC BY 4.0" },
];

/** Index qui avance toutes les `ms` millisecondes (immobile si l’utilisateur réduit les animations). */
export function useTicker(length: number, ms: number) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % length), ms);
    return () => window.clearInterval(timer);
  }, [length, ms]);
  return index;
}

export function Slideshow({ slides, active, className = "hero2-slides" }: { slides: Slide[]; active: number; className?: string }) {
  return (
    <div className={className} aria-hidden="true">
      {slides.map((s, i) => (
        <img key={s.src} src={s.src} alt="" className={i === active ? "is-active" : undefined} decoding="async" />
      ))}
    </div>
  );
}

export function SlideFoot({ slides, active }: { slides: Slide[]; active: number }) {
  return (
    <div className="hero2-foot">
      <span className="hero2-dots" aria-hidden="true">
        {slides.map((s, i) => (
          <i key={s.src} className={i === active ? "is-active" : undefined} />
        ))}
      </span>
      <span className="hero2-credit">
        {slides[active].place}
        {slides[active].credit && ` · Photo : ${slides[active].credit}`}
      </span>
    </div>
  );
}
