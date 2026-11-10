# Guide de l’administrateur

Pour les administrateurs de la plateforme, les formateurs et les coordinateurs d’établissement (cahier des charges,
livrable 8).

## 1. Rôles

| Rôle | Peut |
|---|---|
| Apprenant (`learner`) | suivre les cours, utiliser l’IA, gérer ses données |
| Formateur (`instructor`) | en plus : éditer, valider et publier les cours ; traiter les signalements sur l’IA |
| Coordinateur (`coordinator`) | en plus, dans son établissement : programmes de formation, rapports agrégés, invitations |
| Administrateur (`admin`) | tout : comptes, rôles, plans, établissements, disciplines, limites d’IA, annonces, exports, journal d’audit |

Le premier administrateur se crée en ligne de commande, **après** avoir créé son compte normalement sur le site :

```powershell
.venv\Scripts\python.exe -m app.cli make-admin votre@email.dz
```

Autres commandes : `revoke-admin <e-mail>`, `list-admins`, `set-plan <e-mail> <plan>`, `purge` (conservation des
données). En production, préfixez par `docker compose --env-file .env.production exec app python -m app.cli`.

## 2. Administration de la plateforme (`/admin`)

| Onglet | Contenu |
|---|---|
| **Comptes** | recherche, rôle, plan, quota IA propre, suspension et réactivation (le compte suspendu est déconnecté partout) |
| **Établissements** | liste, plan et nombre de places |
| **Contenus** | édition des cours et leçons : brouillon → validation → publication ; archivage ; retour à la version d’origine |
| **Disciplines** | ajout et désactivation de disciplines (avec glossaire) |
| **IA et quotas** | limites par plan, invités, établissement ; corrections par jour, longueur maximale, durée de dictée ; usage de l’IA par jour et par type |
| **Signalements** | réponses de l’IA signalées par les apprenants : lire, traiter, clore |
| **Annonces, erreurs et exports** | annonce à tous les utilisateurs (dans la cloche), erreurs serveur récentes, exports CSV des comptes et de l’activité |
| **Journal d’audit** | qui a fait quoi et quand (rôles, suspensions, plans, publications, exports…) |

Bonnes pratiques :

- Faites relire chaque cours par un formateur avant de le publier ; un cours publié est visible immédiatement.
- Après un changement de modèle ou de prompt, surveillez les signalements pendant quelques jours.
- Les exports CSV contiennent des données personnelles : ne les partagez qu’avec des personnes autorisées.

## 3. Formateurs

Dans **Administration > Contenus** : choisissez un cours, modifiez le texte, les exemples ou les exercices, enregistrez
le **brouillon**, vérifiez l’aperçu, puis **publiez**. « Revenir à la version d’origine » annule toutes les
modifications de ce cours. Dans **Signalements** : corrigez le contenu ou le prompt concerné, puis clôturez.

## 4. Coordinateurs d’établissement (`/mon-universite`, onglet Pilotage)

- **Inviter** des membres : collez une liste d’e-mails (un par ligne) ; chacun reçoit un lien d’invitation.
- **Programmes de formation** : nom, cours inclus, membres concernés, date limite. L’avancement (terminé, en cours,
  non commencé) s’affiche par programme ; les membres le voient sur leur tableau de bord et reçoivent des rappels.
- **Rapport** : nombre de membres actifs, tests passés, répartition des niveaux, cours suivis, usage de l’IA.
  Téléchargeable en CSV.

Confidentialité : le rapport est **agrégé**. Les réponses, textes et conversations des membres ne sont jamais
visibles. La répartition des niveaux n’est affichée qu’à partir de 5 membres testés, pour qu’on ne puisse pas
retrouver le niveau d’une personne.

Le glossaire propre de l’établissement (onglet Glossaire) est injecté dans les réponses de l’IA pour ses membres.

## 5. Plans

Pas de paiement en ligne : un administrateur attribue les plans (Gratuit, Pro, Établissement). Le plan effectif
d’un utilisateur est le meilleur entre le sien et celui de son établissement. Les limites de chaque plan se règlent
dans **IA et quotas**.
