import { setLang, useLang, type Lang } from "../i18n";

const OPTIONS: { lang: Lang; label: string; name: string; flag: string }[] = [
  { lang: "fr", label: "FR", name: "Français", flag: "flag-fr" },
  { lang: "en", label: "EN", name: "English", flag: "flag-uk" },
];

/** Choix de la langue de l'interface (mémorisé dans le navigateur). */
export function LangSwitch({ dark = false }: { dark?: boolean }) {
  const lang = useLang();
  return (
    <div className={`lang-switch${dark ? " is-dark" : ""}`} role="group" aria-label="Langue · Language">
      {OPTIONS.map((o) => (
        <button
          key={o.lang}
          type="button"
          lang={o.lang}
          aria-pressed={lang === o.lang}
          aria-label={o.name}
          title={o.name}
          onClick={() => setLang(o.lang)}
        >
          <span className={o.flag} aria-hidden="true" /> {o.label}
        </button>
      ))}
    </div>
  );
}
