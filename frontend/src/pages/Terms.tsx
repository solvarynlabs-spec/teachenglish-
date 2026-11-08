import { Link } from "react-router-dom";
import { PanelPage } from "./AccountPages";

/**
 * Conditions d'utilisation, acceptées à l'inscription (SRS §6, étape 2).
 * Les mentions entre crochets sont à compléter par l'éditeur, et le texte à faire valider juridiquement.
 */
export function TermsPage() {
  return (
    <PanelPage wide>
      <article className="legal">
        <p className="eyebrow">Informations légales</p>
        <h1>Conditions d’utilisation</h1>
        <p className="muted">Version 1.0 — applicables à toute personne qui crée un compte TeachInEnglish.</p>

        <h2>Objet du service</h2>
        <p>
          TeachInEnglish aide les enseignants, enseignants-chercheurs, doctorants et étudiants à développer leur anglais
          académique : test de positionnement, parcours personnalisé, leçons, exercices et assistants d’intelligence
          artificielle (IA). Le service est édité par [nom de l’éditeur], [adresse].
        </p>

        <h2>Compte et sécurité</h2>
        <ul>
          <li>Vous fournissez des informations exactes et gardez votre mot de passe confidentiel.</li>
          <li>Un compte est personnel : il ne doit pas être partagé.</li>
          <li>
            L’administration de la plateforme peut suspendre un compte en cas d’usage abusif, de non-respect des présentes
            conditions ou à la demande de l’établissement qui a fourni l’accès.
          </li>
        </ul>

        <h2>Résultats et contenus produits par l’IA</h2>
        <ul>
          <li>
            Les niveaux affichés (CECRL) sont des <strong>estimations</strong> : ils ne constituent pas une certification
            officielle.
          </li>
          <li>
            Les réponses des assistants IA peuvent contenir des erreurs. Elles sont signalées comme générées par l’IA et ne
            remplacent pas un contenu validé par un formateur.
          </li>
          <li>
            Les assistants aident à améliorer la langue ; ils ne doivent pas servir à inventer des résultats, des références ou
            des données scientifiques.
          </li>
        </ul>

        <h2>Usage acceptable</h2>
        <ul>
          <li>Pas de contenu illicite, haineux ou portant atteinte aux droits d’autrui.</li>
          <li>Pas de tentative de contournement des limites d’usage ou d’accès non autorisé aux données d’autres personnes.</li>
          <li>Vos travaux de recherche restent les vôtres : la plateforme ne les publie ni ne les partage.</li>
        </ul>

        <h2>Données personnelles</h2>
        <p>
          Le traitement de vos données est décrit dans la <Link to="/confidentialite">politique de confidentialité</Link>.
          Vous pouvez exporter vos données ou supprimer votre compte à tout moment depuis vos paramètres.
        </p>

        <h2>Évolution des conditions</h2>
        <p>
          Ces conditions peuvent évoluer ; la date de votre acceptation est enregistrée avec votre compte. Contact :
          [e-mail de contact].
        </p>
      </article>
    </PanelPage>
  );
}
