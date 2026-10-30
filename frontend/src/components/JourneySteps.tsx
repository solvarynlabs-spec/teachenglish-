import { Icon } from "./Icon";

/** Les quatre étapes du parcours d'accueil : profil → test → feuille de route → formation. */
const STEPS = ["Profil", "Test de positionnement", "Feuille de route", "Formation"];

export function JourneySteps({ current }: { current: 1 | 2 | 3 | 4 }) {
  return (
    <ol className="jr-steps" aria-label={`Étape ${current} sur ${STEPS.length} : ${STEPS[current - 1]}`}>
      {STEPS.map((label, i) => {
        const n = i + 1;
        const state = n < current ? "is-done" : n === current ? "is-current" : "";
        return (
          <li key={label} className={state} aria-current={n === current ? "step" : undefined}>
            <span className="jr-step-dot" aria-hidden="true">
              {n < current ? <Icon name="check" className="icon icon-xs" /> : n}
            </span>
            <span className="jr-step-label">{label}</span>
          </li>
        );
      })}
    </ol>
  );
}
