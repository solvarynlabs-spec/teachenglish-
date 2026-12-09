/**
 * Section animée de la page d’accueil (thème éducatif) :
 *  1. écran de chargement « Prêt pour le cours… » ;
 *  2. porte-clés 3D (three.js + Rapier) que la souris pousse ;
 *  3. bandeau défilant des disciplines et outils ;
 *  4. une « frise de cours » dont les séquences s’envolent pour former une phrase (GSAP + ScrollTrigger).
 * Respecte « réduire les animations » : tout reste lisible, sans mouvement.
 */
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import "../styles/motion.css";

gsap.registerPlugin(ScrollTrigger);

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- 1. Chargement ---------- */

export function MotionLoader({ ready }: { ready: boolean }) {
  const [count, setCount] = useState(0);
  const [gone, setGone] = useState(reduced());
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (gone) return;
    const state = { n: 0 };
    const tween = gsap.to(state, { n: 90, duration: 1.4, ease: "power2.out", onUpdate: () => setCount(Math.round(state.n)) });
    // Ne jamais bloquer la page : on sort au plus tard après 4 s.
    const safety = window.setTimeout(() => finish(), 4000);
    return () => {
      tween.kill();
      window.clearTimeout(safety);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finish = () => {
    if (!ref.current) return setGone(true);
    // Onglet en arrière-plan : les animations sont suspendues, on retire l’écran quoi qu’il arrive.
    window.setTimeout(() => setGone(true), 1600);
    const state = { n: 90 };
    gsap
      .timeline({ onComplete: () => setGone(true) })
      .to(state, { n: 100, duration: 0.35, onUpdate: () => setCount(Math.round(state.n)) })
      .to(ref.current.querySelector(".lm-word"), { yPercent: -110, duration: 0.5, ease: "power3.in" })
      .to(ref.current, { clipPath: "inset(0 0 100% 0)", duration: 0.7, ease: "power4.inOut" }, "-=0.15");
  };

  useEffect(() => {
    if (ready && !gone) finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  if (gone) return null;
  return (
    <div className="lm-loader" ref={ref} role="status" aria-live="polite">
      <div className="lm-mask">
        <p className="lm-word">
          Prêt pour le cours<span className="lm-dots">…</span>
        </p>
      </div>
      <p className="lm-count" aria-hidden="true">
        {String(count).padStart(3, "0")}
      </p>
      <span className="lm-bar" style={{ transform: `scaleX(${count / 100})` }} aria-hidden="true" />
    </div>
  );
}

/* ---------- 2. Porte-clés ---------- */

export function KeychainStage({ onReady }: { onReady: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let disposed = false;
    let instance: { start: () => void; dispose: () => void } | null = null;
    const canvas = canvasRef.current;
    if (!canvas) return;
    // WebGL indisponible : on affiche simplement le texte.
    const probe = document.createElement("canvas");
    if (!(probe.getContext("webgl2") || probe.getContext("webgl"))) {
      setFailed(true);
      onReady();
      return;
    }
    import("./keychain")
      .then(({ createKeychain }) =>
        createKeychain(canvas, {
          reducedMotion: reduced(),
          onReady: () => {
            onReady();
          },
        })
      )
      .then((k) => {
        if (disposed) return k.dispose();
        instance = k;
        k.start();
      })
      .catch(() => {
        setFailed(true);
        onReady();
      });
    return () => {
      disposed = true;
      instance?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="lm-stage">
      <div className="lm-stage-copy">
        <p className="lm-kicker">Teach · Learn · Excel</p>
        <h2 lang="en">
          All the English of your discipline, <em>right at your fingertips</em>.
        </h2>
        <p className="lm-lead" lang="en">
          Terminology notebook, level test, AI agents and live classes: every teaching tool you need, hooked on the same
          ring. Move your mouse over it.
        </p>
      </div>
      {!failed && <canvas ref={canvasRef} className="lm-canvas" aria-label="3D keychain: notebook, globe, letter E and pencil" role="img" />}
    </div>
  );
}

/* ---------- 3. Bandeau défilant ---------- */

const TICKER = [
  "Médecine & Santé",
  "Ingénierie",
  "Sciences économiques",
  "Droit",
  "Informatique",
  "Sciences de la nature",
  "Lettres & langues",
  "Architecture",
  "Test CECRL",
  "Speaking 3D",
  "Cours en ligne",
  "Glossaires A → Z",
];

export function MotionTicker() {
  return (
    <div className="lm-ticker" aria-label="Disciplines et outils">
      <div className="lm-ticker-track">
        {[0, 1].map((copy) => (
          <ul key={copy} aria-hidden={copy === 1}>
            {TICKER.map((item) => (
              <li key={item}>
                <span className="lm-ticker-dot" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}

/* ---------- 4. Frise → phrase ---------- */

type Clip = { id: string; label: string; src: string; track: number; start: number; length: number };

const CLIPS: Clip[] = [
  { id: "amphi", label: "Séance amphi", src: "/static/img/outils/seance-amphi.jpg", track: 0, start: 2, length: 22 },
  { id: "speaking", label: "Speaking", src: "/static/img/outils/speaking.jpg", track: 1, start: 14, length: 26 },
  { id: "recherche", label: "Publication", src: "/static/img/outils/recherche.jpg", track: 0, start: 40, length: 24 },
  { id: "campus", label: "Campus", src: "/static/img/campus/usthb.jpg", track: 2, start: 30, length: 30 },
  { id: "quiz", label: "Quiz", src: "/static/img/outils/quiz.jpg", track: 1, start: 62, length: 20 },
  { id: "expliquer", label: "Terminologie", src: "/static/img/outils/expliquer.jpg", track: 2, start: 72, length: 24 },
];

/* La phrase finale : du texte, et des emplacements où les séquences viennent se poser. */
const SENTENCE: (string | { slot: string })[] = [
  "Enseignez",
  { slot: "amphi" },
  "en anglais,",
  { slot: "speaking" },
  "publiez",
  { slot: "recherche" },
  "dans le monde",
  { slot: "campus" },
  "— et évaluez",
  { slot: "quiz" },
  "avec les bons mots.",
  { slot: "expliquer" },
];

export function TimelineStatement() {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const section = root.current;
    if (!section || reduced()) {
      section?.classList.add("is-static");
      return;
    }
    const ctx = gsap.context(() => {
      const stage = section.querySelector<HTMLElement>(".tl-stage")!;
      const rel = (el: Element) => {
        const a = el.getBoundingClientRect();
        const b = stage.getBoundingClientRect();
        return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height };
      };
      const tl = gsap.timeline({
        defaults: { ease: "power2.inOut" },
        scrollTrigger: { trigger: section, start: "top top", end: "+=160%", scrub: 0.8, pin: true, invalidateOnRefresh: true },
      });
      tl.to(".tl-playhead", { left: "100%", duration: 0.35, ease: "none" }, 0);
      CLIPS.forEach((clip, i) => {
        const el = section.querySelector<HTMLElement>(`[data-clip="${clip.id}"]`)!;
        const from = () => rel(section.querySelector(`[data-from="${clip.id}"]`)!);
        const to = () => rel(section.querySelector(`[data-slot="${clip.id}"]`)!);
        gsap.set(el, { x: () => from().x, y: () => from().y, width: () => from().w, height: () => from().h });
        tl.to(
          el,
          { x: () => to().x, y: () => to().y, width: () => to().w, height: () => to().h, borderRadius: 999, duration: 0.5 },
          0.3 + i * 0.07
        );
      });
      tl.to(".tl-editor", { autoAlpha: 0, y: -20, duration: 0.3 }, 0.35);
      tl.fromTo(".tl-word", { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, stagger: 0.04, duration: 0.3 }, 0.55);
      tl.to(".tl-clip-label", { autoAlpha: 0, duration: 0.15 }, 0.35);
    }, section);
    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener("load", refresh);
    return () => {
      window.removeEventListener("load", refresh);
      ctx.revert();
    };
  }, []);

  return (
    <section className="tl-section" ref={root} aria-labelledby="tl-title">
      <div className="tl-stage">
        <div className="tl-editor" aria-hidden="true">
          <div className="tl-editor-bar">
            <span className="tl-rec" /> Séquence de cours · 00:{"00"}:{"00"}
            <span className="tl-editor-hint">Faites défiler ↓</span>
          </div>
          <div className="tl-ruler">
            {Array.from({ length: 11 }, (_, i) => (
              <span key={i}>{String(i * 6).padStart(2, "0")}′</span>
            ))}
          </div>
          <div className="tl-tracks">
            {["Cours", "Oral", "Recherche"].map((name, t) => (
              <div className="tl-track" key={name}>
                <span className="tl-track-name">{name}</span>
                <div className="tl-track-lane">
                  {CLIPS.filter((c) => c.track === t).map((c) => (
                    <span key={c.id} className="tl-from" data-from={c.id} style={{ left: `${c.start}%`, width: `${c.length}%` }} />
                  ))}
                </div>
              </div>
            ))}
            <span className="tl-playhead" />
          </div>
        </div>

        <h2 className="tl-sentence" id="tl-title">
          {SENTENCE.map((part, i) =>
            typeof part === "string" ? (
              <span className="tl-word" key={i}>
                {part}{" "}
              </span>
            ) : (
              <span
                className="tl-slot"
                data-slot={part.slot}
                key={i}
                aria-hidden="true"
                style={{ backgroundImage: `url(${CLIPS.find((c) => c.id === part.slot)!.src})` }}
              />
            )
          )}
        </h2>

        {CLIPS.map((c) => (
          <span key={c.id} className="tl-clip" data-clip={c.id} aria-hidden="true">
            <img src={c.src} alt="" loading="lazy" />
            <span className="tl-clip-label">{c.label}</span>
          </span>
        ))}
      </div>
    </section>
  );
}
