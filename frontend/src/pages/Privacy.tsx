import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { PanelPage } from "./AccountPages";

/**
 * Politique de confidentialité — décrit le traitement réellement effectué par l'application.
 * Les mentions entre crochets sont à compléter par l'éditeur, et le texte à faire valider juridiquement.
 */
/** Où tourne l’IA (configuration du serveur) : sur nos serveurs, ou chez un fournisseur externe comme Groq. */
export function useAiProvider() {
  const [provider, setProvider] = useState<{ external: boolean; name: string } | null>(null);
  useEffect(() => {
    api.publicLimits().then(
      (l) => setProvider({ external: l.ai_provider === "external", name: l.ai_provider_name ?? "" }),
      () => setProvider(null)
    );
  }, []);
  return provider;
}

export function PrivacyPage() {
  const provider = useAiProvider();
  return (
    <PanelPage wide>
      <article className="legal">
        <p className="eyebrow">Données personnelles</p>
        <h1>Politique de confidentialité</h1>
        <p className="muted">
          Applicable à TeachInEnglish. Cadre : loi algérienne n° 18-07 du 10 juin 2018 relative à la protection des personnes
          physiques dans le traitement des données à caractère personnel et, pour les utilisateurs situés dans l’Union
          européenne, le RGPD.
        </p>

        <h2>Responsable du traitement</h2>
        <p>
          [Nom de l’éditeur], [adresse], [e-mail de contact pour les données personnelles]. Le traitement est déclaré auprès de
          l’Autorité nationale de protection des données à caractère personnel (ANPDP) : [référence].
        </p>

        <h2>Données traitées et finalités</h2>
        <ul>
          <li>
            <strong>Compte</strong> : adresse e-mail, nom d’usage, mot de passe (stocké uniquement sous forme chiffrée par
            hachage), date d’inscription et de confirmation de l’adresse — pour vous identifier et sécuriser l’accès.
          </li>
          <li>
            <strong>Profil académique</strong> : catégorie (professeur, doctorant, étudiant…), discipline, établissement,
            faculté, objectifs d’apprentissage, format préféré et niveau déclaré — pour personnaliser votre parcours. La date
            d’acceptation des conditions d’utilisation et votre rôle sur la plateforme sont aussi enregistrés.
          </li>
          <li>
            <strong>Profil pédagogique</strong> : statut (professeur, chercheur, doctorant), discipline, résultats du test de
            positionnement — pour personnaliser les exercices et la feuille de route.
          </li>
          <li>
            <strong>Conversations avec les agents IA</strong> : messages échangés — pour fournir les réponses, garder le contexte
            de la séance et calculer votre progression et votre quota quotidien.
          </li>
          <li>
            <strong>Établissement</strong> (si vous en rejoignez un) : votre appartenance et votre rôle. Les administrateurs de
            l’établissement voient votre nom, votre e-mail, votre nombre de messages, votre dernier niveau et votre dernière
            activité — jamais le contenu de vos conversations.
          </li>
          <li>
            <strong>Messagerie et calendrier</strong> : messages échangés avec les membres de votre établissement (date de
            lecture comprise) et événements que vous créez — pour les afficher à vous et à vos destinataires. Les événements
            publiés par un administrateur sont visibles de tous les membres de l’établissement.
          </li>
          <li>
            <strong>Journaux techniques</strong> : méthode, adresse et code de réponse des requêtes, durée, identifiant de
            requête — pour la sécurité et le diagnostic des pannes. Ils ne contiennent ni mot de passe ni contenu de message.
          </li>
        </ul>

        <h2>Intelligence artificielle</h2>
        {provider?.external ? (
          <p>
            Les réponses sont générées par un modèle de langage fourni par <strong>{provider.name}</strong>, un prestataire
            externe : le texte de vos messages, de vos textes à corriger et de vos réponses au test lui est transmis pour
            produire la réponse, avec votre discipline et votre profil, mais jamais votre nom, votre e-mail ni l’audio. Ce
            traitement est soumis aux conditions de ce prestataire. La dictée vocale utilise le service de reconnaissance vocale
            de votre navigateur (Chrome, Edge…), soumis aux conditions de son éditeur.
          </p>
        ) : (
          <p>
            Les réponses sont générées par un modèle de langage hébergé sur nos serveurs (Ollama). Vos messages ne sont pas
            transmis à un fournisseur d’IA tiers et ne servent pas à entraîner de modèle. La dictée vocale utilise le service de
            reconnaissance vocale de votre navigateur (Chrome, Edge…), soumis aux conditions de son éditeur.
          </p>
        )}

        <h2>Durées de conservation</h2>
        <ul>
          <li>Compte, profil, diagnostics, conversations, messages et événements : tant que le compte existe, puis suppression immédiate à sa clôture.</li>
          <li>Conversations en mode invité (sans compte) : 30 jours.</li>
          <li>Tests de positionnement en cours ou terminés : 30 jours (le résultat final reste dans votre historique).</li>
          <li>Sessions de connexion : 30 jours ; liens envoyés par e-mail : 48 h (confirmation) et 1 h (mot de passe).</li>
        </ul>

        <h2>Cookies et stockage local</h2>
        <p>
          Un seul cookie, strictement nécessaire : le cookie de session <code>tie_session</code> (HttpOnly), déposé à la
          connexion. Le navigateur conserve aussi votre profil de parcours (stockage local) pour le mode invité. Aucun cookie
          publicitaire ni outil de mesure d’audience tiers n’est utilisé.
        </p>

        <h2>Destinataires et hébergement</h2>
        <p>
          Les données sont hébergées chez [hébergeur, pays]. Les e-mails transactionnels passent par [fournisseur SMTP]. Aucune
          donnée n’est vendue ni cédée.
        </p>

        <h2>Vos droits</h2>
        <p>
          Vous pouvez à tout moment, depuis « Mon compte » : <strong>télécharger</strong> toutes vos données (format JSON),{" "}
          <strong>corriger</strong> votre profil et <strong>supprimer</strong> définitivement votre compte. Pour toute autre
          demande (opposition, limitation, réclamation), écrivez à [e-mail de contact] ; vous pouvez aussi saisir l’ANPDP.
        </p>

        <p className="muted legal-note">Dernière mise à jour : [date].</p>
      </article>
    </PanelPage>
  );
}
