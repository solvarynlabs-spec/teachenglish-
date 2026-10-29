# TeachInEnglish — anglais pédagogique universitaire

Prototype local pour **enseignants-chercheurs, professeurs d’université et doctorants algériens** qui passent du français (ou de l’arabe) vers l’anglais afin de :

- dispenser des cours magistraux et animer des TD/TP ;
- maîtriser le vocabulaire scientifique par discipline ;
- gérer les questions / débats en séance ;
- soutenir une thèse, présenter en conférence et rédiger des articles peer-reviewed.

Ce n’est **pas** de l’anglais généraliste (tourisme / business informel), mais de l’anglais didactique et académique de haut niveau.

## Parcours utilisateur

1. **Accueil** (`/`) — mission, disciplines, étapes
2. **Profil** (`/profil`) — Professeur / Chercheur / Doctorant + discipline
3. **Diagnostic** (`/diagnostic`) — test **adaptatif** de 12 questions, corrigé côté serveur
4. **Feuille de route** (`/feuille-de-route`) — niveau CECRL indicatif, score par compétence, modules recommandés, corrigé détaillé
5. **Espace de formation** (`/formation`) — 12 agents IA (réponses en streaming, Markdown), coach oral 3D avec dictée vocale, glossaires FR↔EN

### Test de positionnement adaptatif

Banque de 32 questions (`app/data/diagnostic_bank.py`) : 4 compétences (cours magistral, vocabulaire, interaction,
recherche) × 4 niveaux (A2 → C1). Chaque compétence démarre en B1 ; une bonne réponse fait monter d’un niveau,
une erreur fait descendre. Les bonnes réponses ne quittent jamais le serveur. Le niveau est estimé par une moyenne
pondérée (les dernières réponses comptent davantage) — c’est un niveau **indicatif**, pas une certification.

Les termes du glossaire cités dans un message sont injectés dans le prompt comme équivalents de référence.
La dictée vocale utilise l’API Web Speech du navigateur (Chrome / Edge).

## Comptes

L’application reste utilisable en **invité** (profil dans le navigateur). Avec un **compte** (e-mail + mot de passe),
le profil, l’historique des diagnostics, les conversations et la progression sont enregistrés côté serveur et
retrouvés sur tout appareil. À la création du compte, le profil invité du navigateur y est rattaché.

- Mots de passe hachés avec scrypt (bibliothèque standard Python), jamais stockés en clair.
- Session par cookie `HttpOnly`, `SameSite=Lax` (et `Secure` si `TIE_COOKIE_SECURE=true`) ; seul le hachage du jeton est stocké.
- 10 échecs de connexion par e-mail en 15 min → blocage temporaire (en mémoire, un seul processus).
- Une conversation n’est lisible, prolongeable et supprimable que par son propriétaire (compte ou invité).
- **Confirmation de l’adresse e-mail** à l’inscription (lien valable 48 h) et **mot de passe oublié** (lien valable 1 h,
  à usage unique, ferme toutes les sessions). La réponse de « mot de passe oublié » ne révèle pas si un compte existe.
- Changement de mot de passe depuis « Mon compte » (les autres appareils sont déconnectés).

## Plans et quotas

Pas de paiement en ligne : les plans sont attribués par un administrateur de la plateforme.

| Plan | Messages / jour | Places par établissement |
|---|---|---|
| Invité (sans compte, par adresse IP) | 10 (`TIE_GUEST_DAILY_MESSAGES`) | — |
| Gratuit | 30 | 5 |
| Pro | 300 | 5 |
| Établissement | 500 | 200 (modifiable) |

Le plan effectif d’un utilisateur est le meilleur entre le sien et celui de son établissement. Le compteur repart à
zéro à minuit UTC ; un message qui échoue côté IA n’est pas décompté. Les valeurs sont dans `app/services/plans.py`.

## Établissements (multi-tenant)

- Tout utilisateur connecté peut **créer l’espace de son établissement** (page « Établissement ») et en devient administrateur.
- **Invitations par lien** (rôle, nombre d’utilisations, durée) ; le lien n’est affiché qu’à sa création et peut être révoqué.
- **Tableau des membres** : rôle, messages envoyés, dernier niveau CECRL, dernière activité ; retrait d’un membre.
  L’établissement garde toujours au moins un administrateur ; quand le dernier membre part, l’espace est supprimé.
- **Glossaire de l’établissement** : termes FR ↔ EN propres à l’université, affichés en tête du glossaire des membres
  et injectés dans le prompt de l’IA comme équivalents de référence.

## Administration de la plateforme

Page `/admin` (comptes avec `is_admin`) : statistiques, plan de chaque compte, plan et nombre de places de chaque
établissement, droits d’administration. Le premier administrateur se nomme en ligne de commande :

```powershell
python -m app.cli make-admin vous@universite.dz    # le compte doit déjà exister
python -m app.cli set-plan collegue@universite.dz pro
python -m app.cli list-admins
```

## Mise en production (Ollama sur serveur GPU)

- **Ollama** tourne sur un serveur GPU, derrière un reverse proxy HTTPS (Nginx, Caddy…) qui exige un jeton :
  `TIE_OLLAMA_HOST=https://gpu.mon-domaine.dz` et `TIE_OLLAMA_API_KEY=…` (envoyé en `Authorization: Bearer …`).
  Ne jamais exposer le port 11434 d’Ollama directement sur Internet.
- **Application** derrière HTTPS : `TIE_COOKIE_SECURE=true`, `TIE_PUBLIC_URL=https://app.mon-domaine.dz`, et uvicorn
  lancé avec `--proxy-headers --forwarded-allow-ips=<IP du proxy>` (sinon le quota invité voit l’IP du proxy).
- **E-mails** : renseigner `TIE_SMTP_*` (Brevo, Mailgun, Gmail…). Sans `TIE_SMTP_HOST`, ils sont écrits dans le journal.
- **Base** : PostgreSQL via `TIE_DATABASE_URL` (installer un pilote, ex. `pip install psycopg[binary]`).
- Les limites en mémoire (tentatives de connexion, quota invité) supposent **un seul processus** uvicorn.

## API principale

- `POST /api/chat` — réponse complète en JSON
- `POST /api/chat/stream` — même requête, réponse en NDJSON : `meta`, puis des `delta`, puis `done` (ou `error`)
- `POST /api/auth/register` · `POST /api/auth/login` · `POST /api/auth/logout` · `GET /api/auth/me`
- `GET|PUT /api/me/profile` · `GET|POST /api/me/diagnostics` · `GET /api/me/progress`
- `POST /api/diagnostic/attempts` · `GET /api/diagnostic/attempts/{id}` · `POST /api/diagnostic/attempts/{id}/answer`
- `POST /api/auth/verify-email` · `POST /api/auth/verify-email/resend` · `POST /api/auth/password/forgot` ·
  `POST /api/auth/password/reset` · `PUT /api/auth/password` · `GET /api/me/usage`
- `GET|POST|PATCH /api/org` · `POST /api/org/leave` · `/api/org/members` · `/api/org/invitations` · `/api/org/terms` ·
  `GET /api/invitations/{token}` · `POST /api/invitations/{token}/accept`
- `/api/admin/stats` · `/api/admin/plans` · `/api/admin/users` · `/api/admin/organizations`

## Prérequis

- Python installé
- Node.js 20+ (pour construire le frontend React)
- Ollama installé et démarré
- Au moins un modèle (`qwen2.5:7b` ou `llama3.2:3b`)

## Lancer (Windows PowerShell)

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
cd frontend; npm install; npm run build; cd ..
ollama list
python -m uvicorn main:app --reload
```

- App : http://127.0.0.1:8000 (frontend React construit dans `frontend/dist`)
- Docs API : http://127.0.0.1:8000/docs
- Ancien frontend (JS sans framework) : http://127.0.0.1:8000/legacy — c’est aussi lui qui est servi sur `/` tant que `frontend/dist` n’est pas construit.

### Développer le frontend

```powershell
python -m uvicorn main:app --reload    # terminal 1 : API sur :8000
cd frontend; npm run dev               # terminal 2 : http://localhost:5173 (rechargement à chaud, /api relayé vers :8000)
```

Frontend : React 19 + TypeScript + Vite, sans bibliothèque UI. Design system dans `frontend/src/styles/`
(`tokens.css` : couleurs, typographie, espacements, rayons, mouvements ; `base.css` : composants partagés).

## Configuration

Copier `.env.example` en `.env` (facultatif) :

| Variable | Défaut | Rôle |
|---|---|---|
| `TIE_DEFAULT_MODEL` | `qwen2.5:7b` | Modèle Ollama par défaut |
| `TIE_DB_PATH` | `teachinenglish.db` | Base SQLite (relatif à la racine ou absolu) |
| `TIE_DATABASE_URL` | *(SQLite ci-dessus)* | URL SQLAlchemy complète, ex. PostgreSQL |
| `TIE_OLLAMA_HOST` | *(défaut Ollama)* | URL du serveur Ollama |
| `TIE_SESSION_DAYS` | `30` | Durée des sessions de connexion |
| `TIE_COOKIE_SECURE` | `false` | `true` derrière HTTPS |

## Base de données et migrations

Le schéma est géré par **Alembic** (`migrations/`). Les migrations sont appliquées automatiquement au démarrage ;
une base existante créée par l’ancien prototype est reprise telle quelle (aucun message perdu).
Commande manuelle : `alembic upgrade head`. Nouvelle migration : `alembic revision --autogenerate -m "..."`.

## Structure

```
app/
├── main.py              # create_app() : montage statique + routeurs
├── core/config.py       # paramètres (.env / variables d'environnement)
├── core/security.py     # hachage des mots de passe, jetons de session
├── models.py            # modèles SQLAlchemy (users, sessions, profiles, diagnostic_results, messages)
├── db.py                # moteur, sessions, migrations, stockage des conversations
├── api/deps.py          # utilisateur courant (cookie de session)
├── api/routers/         # health, catalog, terms, chat, auth, me, diagnostic, organizations, admin
├── schemas/             # modèles Pydantic requête / réponse
├── services/agents.py   # agents et construction du prompt système
├── services/diagnostic.py # moteur du test adaptatif
├── services/auth.py     # comptes, sessions, jetons e-mail, limitation des tentatives
├── services/email.py    # envoi SMTP (ou journal en développement)
├── services/plans.py    # plans et quotas quotidiens
├── services/organizations.py # établissements, invitations, glossaires
├── cli.py               # commandes d'administration
├── services/llm.py      # client Ollama (injecté comme dépendance)
├── data/diagnostic_bank.py # banque de questions du test
└── data/terminology.py  # glossaires FR ↔ EN
migrations/              # Alembic
frontend/                # frontend React + TypeScript (Vite) → frontend/dist
├── src/pages/           # Landing, Onboarding, Diagnostic, Roadmap, Training, Organization, Admin, AccountPages
├── src/components/      # navigation, fenêtre de compte, icônes
├── src/state/           # contexte : catalogue, compte, profil (synchro serveur)
├── src/lib/             # API, streaming NDJSON, Markdown, avatar 3D, voix / dictée
└── src/styles/          # design system (tokens, composants, pages)
static/                  # ancien frontend (servi sur /legacy) + images et modèle 3D partagés
tests/                   # tests pytest (Ollama simulé, base temporaire)
```

Les fichiers racine `main.py`, `agents.py`, `database.py` et `terminology.py` sont conservés comme points d'entrée de compatibilité (`uvicorn main:app` fonctionne toujours).

## Tests

```powershell
pip install -r requirements-dev.txt
python -m pytest
```

Les tests n'appellent pas Ollama et n'écrivent pas dans `teachinenglish.db`.

Frontend : `cd frontend; npm test` (Vitest) et `npm run typecheck`.

## Profils & disciplines

Profils : professeur, chercheur, doctorant.

Disciplines : pédagogie/amphi, physique, médecine, génie, économie, biologie, informatique, NLP.

## Agents (espace formation)

Speaking 3D, Expliquer, Comparer, Traduire, Quiz, Corpus, Progression, Fiche, Séance amphi, Prononciation, NLP & Terminologie, Recherche & publication.

## Notes

- Données dans `teachinenglish.db` (SQLite) ; le `localStorage` (`teachinenglish_profile`) sert de cache / mode invité.
- Avant une mise en ligne : HTTPS + `TIE_COOKIE_SECURE=true`, PostgreSQL, et vérification d’e-mail / mot de passe oublié (pas encore implémentés).
- Les définitions IA peuvent être incorrectes : vérifier les termes critiques.
