import { useEffect, useRef, useState, type ReactNode } from "react";
import { animate, domAnimation, LazyMotion, m, MotionConfig, useInView, useReducedMotion } from "motion/react";

/** Courbe « ease-out-quint » partagée avec --ease (tokens.css). */
export const EASE = [0.22, 1, 0.36, 1] as const;

/** Racine des animations : fonctionnalités chargées à la demande, prefers-reduced-motion respecté. */
export function MotionRoot({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}

/** Entrée de page (fondu + 8 px). Pas d'animation de sortie : la navigation n'attend jamais. */
export function PageTransition({ id, children }: { id: string; children: ReactNode }) {
  return (
    <m.div
      key={id}
      className="page-transition"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: EASE }}
    >
      {children}
    </m.div>
  );
}

const staggerParent = {
  hidden: {},
  show: { transition: { staggerChildren: 0.04, delayChildren: 0.04 } },
};

const staggerChild = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.32, ease: EASE } },
};

/** Grille « bento » : les tuiles apparaissent l'une après l'autre (40 ms). */
export function BentoGrid({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <m.div className={`bento ${className}`.trim()} variants={staggerParent} initial="hidden" animate="show">
      {children}
    </m.div>
  );
}

/** Élément animé d'une BentoGrid (ou de toute liste en cascade). */
export function StaggerItem({
  children,
  className,
  as = "div",
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "section" | "article" | "li";
}) {
  const Tag = m[as];
  return (
    <Tag className={className} variants={staggerChild}>
      {children}
    </Tag>
  );
}

/** Apparition au défilement (pages marketing) : une seule fois, 12 px, sans bloquer le contenu. */
export function Reveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <m.div
      className={className}
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.45, ease: EASE, delay }}
    >
      {children}
    </m.div>
  );
}

/** Nombre qui « compte » jusqu'à sa valeur une fois visible. */
export function CountUp({
  value,
  format = (n) => String(Math.round(n)),
}: {
  value: number;
  format?: (n: number) => string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? value : 0);

  useEffect(() => {
    if (!inView) return;
    if (reduce) {
      setShown(value);
      return;
    }
    const controls = animate(0, value, {
      duration: 0.6,
      ease: EASE,
      onUpdate: setShown,
    });
    return () => controls.stop();
  }, [inView, reduce, value]);

  return (
    <span ref={ref} className="tabular">
      {format(shown)}
    </span>
  );
}
