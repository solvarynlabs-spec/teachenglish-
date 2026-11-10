import { Link } from "react-router-dom";
import { Icon } from "./Icon";
import { useApp } from "../state/AppContext";

/**
 * Panneaux promotionnels de la plateforme (photos Wikimedia Commons, voir static/img/credits.json).
 * Le panneau de la barre latérale présente l’offre établissement ; la bannière du tableau de bord
 * met en avant l’étape la plus utile pour l’utilisateur.
 */

export function SidePromo({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <aside className="side-promo" aria-label="Offre établissement">
      <div className="side-promo-media">
        <img src="/static/img/maqam-echahid.jpg" alt="Le Maqam Echahid, à Alger" loading="lazy" decoding="async" />
        <span className="side-promo-tag">Établissements</span>
        <a className="side-promo-credit" href="https://commons.wikimedia.org/wiki/File:Maqam_Echahid_Algiers.jpg" target="_blank" rel="noreferrer">
          Photo : Magharebia · CC BY 2.0
        </a>
      </div>
      <div className="side-promo-body">
        <p className="side-promo-title">Toute votre université en anglais académique</p>
        <ul className="side-promo-points">
          <li>
            <Icon name="check" className="icon icon-sm" /> Parcours pour les enseignants
          </li>
          <li>
            <Icon name="check" className="icon icon-sm" /> Rapports de progression
          </li>
          <li>
            <Icon name="check" className="icon icon-sm" /> Glossaire de l’établissement
          </li>
        </ul>
        <Link to="/mon-universite" className="btn btn-sm side-promo-cta" onClick={onNavigate}>
          Découvrir l’offre <Icon name="arrowRight" className="icon icon-sm" />
        </Link>
      </div>
    </aside>
  );
}

type Promo = {
  kicker: string;
  title: string;
  text: string;
  cta: string;
  to: string;
  photo: string;
  credit: string;
};

const PROMOS: Record<"test" | "account" | "conference", Promo> = {
  test: {
    kicker: "Commencez ici",
    title: "Connaissez votre niveau d’anglais académique",
    text: "Le test adaptatif mesure votre compréhension, votre vocabulaire et votre grammaire, puis construit votre parcours.",
    cta: "Passer le test de niveau",
    to: "/test-de-niveau",
    photo: "/static/img/pages/test-de-niveau.jpg",
    credit: "Nillerdk · CC BY-SA 3.0",
  },
  account: {
    kicker: "Gratuit",
    title: "Gardez votre progression sur tous vos appareils",
    text: "Créez votre compte pour enregistrer vos cours, vos résultats et vos conversations avec les agents IA.",
    cta: "Créer mon compte",
    to: "/parametres",
    photo: "/static/img/outils/speaking.jpg",
    credit: "Grupoaula12 · CC BY-SA 4.0",
  },
  conference: {
    kicker: "Nouveau",
    title: "Préparez votre prochaine conférence internationale",
    text: "Plan de présentation, phrases clés et questions du public : l’agent Recherche & publication vous accompagne.",
    cta: "Essayer l’outil",
    to: "/formation?agent=recherche",
    photo: "/static/img/outils/recherche.jpg",
    credit: "IAEA Imagebank · CC BY 2.0",
  },
};

export function PromoBanner({ hasLevel, signedIn }: { hasLevel: boolean; signedIn: boolean }) {
  const { openAccount } = useApp();
  const promo = !hasLevel ? PROMOS.test : !signedIn ? PROMOS.account : PROMOS.conference;
  return (
    <section className="promo-banner" aria-label={promo.title}>
      <div className="promo-banner-copy">
        <span className="promo-kicker">
          <Icon name="megaphone" className="icon icon-sm" /> {promo.kicker}
        </span>
        <h2>{promo.title}</h2>
        <p>{promo.text}</p>
        {promo === PROMOS.account ? (
          <button type="button" className="btn btn-sm promo-cta" onClick={() => openAccount("register")}>
            {promo.cta} <Icon name="arrowRight" className="icon icon-sm" />
          </button>
        ) : (
          <Link to={promo.to} className="btn btn-sm promo-cta">
            {promo.cta} <Icon name="arrowRight" className="icon icon-sm" />
          </Link>
        )}
      </div>
      <div className="promo-banner-media">
        <img src={promo.photo} alt="" loading="lazy" decoding="async" />
        <span className="photo-credit">Photo : {promo.credit}</span>
      </div>
    </section>
  );
}
