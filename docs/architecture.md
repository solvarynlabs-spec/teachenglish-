# Documentation technique

Cahier des charges : livrables 3 à 5 (code source, schéma de base de données) et §9 (architecture technique).

## 1. Vue d’ensemble

```
Navigateur (React + TypeScript)
   │  HTTPS, cookie de session HttpOnly
   ▼
Caddy (TLS, compression)  ──►  Application FastAPI (Python)  ──►  PostgreSQL (ou SQLite en développement)
                                     │
                                     └──►  Ollama (modèle de langage, serveur GPU) — jeton Bearer
```

| Composant | Technologie | Rôle |
|---|---|---|
| Interface | React 19, TypeScript, Vite, React Router | Pages, appels à l’API, voix (Web Speech du navigateur), traduction FR/EN |
| API | FastAPI, Pydantic, SQLAlchemy 2, Alembic | Règles métier, sécurité, quotas, orchestration de l’IA |
| Base de données | PostgreSQL 17 (production), SQLite (développement) | Comptes, progression, résultats, contenus édités, journal d’audit |
| IA | Ollama (`qwen2.5:7b` par défaut) | Agents, correction de texte, évaluation de l’écrit et de l’oral du test |
| Voix | API Web Speech du navigateur | Lecture à voix haute et dictée ; **aucun audio n’est envoyé au serveur** |
| Proxy | Caddy 2 | HTTPS (Let’s Encrypt), en-têtes de sécurité, flux non mis en tampon |

Le serveur web ne sert qu’un seul processus applicatif (les limites gardées en mémoire — tentatives de connexion,
quota invité, journal d’erreurs récentes — le supposent). Les contenus et disciplines édités sont, eux, partagés entre
processus grâce à un numéro de version en base.

## 2. Organisation du code

```
app/
├── main.py                 create_app() : routeurs, fichiers statiques, purge périodique, démarrage
├── cli.py                  commandes d’administration (make-admin, set-plan, purge…)
├── core/                   configuration (.env), sécurité (hachage, jetons), journaux et en-têtes
├── models.py               modèles SQLAlchemy (voir §3)
├── db.py                   moteur, sessions, migrations au démarrage, stockage des conversations
├── api/deps.py             utilisateur courant, contrôle des rôles (require_roles), fraîcheur du catalogue
├── api/routers/            un fichier par domaine (voir §4)
├── schemas/                modèles Pydantic d’entrée/sortie
├── data/                   contenus versionnés avec le code : cours (courses_*.py), banque du test,
│                           glossaires, options du profil
└── services/               logique métier :
    ├── agents.py           les 6 agents IA et la construction des prompts
    ├── llm.py              client Ollama (injecté comme dépendance, simulé dans les tests)
    ├── diagnostic.py       moteur du test de positionnement
    ├── learning_path.py    parcours personnalisé
    ├── writing.py          correction de texte par l’IA
    ├── dashboard.py        tableau de bord de l’apprenant
    ├── notifications.py    notifications et rappels
    ├── content.py          édition des cours (brouillon / publication)
    ├── coordination.py     espace du coordinateur d’établissement
    ├── limits.py, plans.py quotas et limites d’usage de l’IA
    ├── roles.py            rôles, suspension, journal d’audit
    ├── disciplines.py      disciplines configurables
    └── privacy.py          export, suppression de compte, conservation des données
frontend/src/
├── pages/                  une page par écran
├── components/             composants partagés (coque, parcours, cloche, administration…)
├── lib/                    client API, flux NDJSON, Markdown, voix
├── i18n/                   traduction FR → EN (dictionnaire en.ts + runtime JSX)
├── data/                   agents, compétences
└── styles/                 design system (tokens.css, srs-theme.css…)
migrations/versions/        migrations Alembic 0001 → 0013
tests/                      tests pytest (IA simulée, base temporaire)
deploy/                     Caddyfile, serveur GPU Ollama
```

### Traduction de l’interface (FR / EN)

L’interface est écrite en français. Un runtime JSX (`frontend/src/i18n/jsx-runtime.ts`) traduit à la volée les textes
et les attributs `placeholder`, `title`, `aria-label`, `alt` à partir de `frontend/src/i18n/en.ts` (correspondances
exactes et modèles avec parties variables). Un texte absent du dictionnaire reste en français. Le contenu des leçons
reste en français.

## 3. Modèle de données

Tables principales (cahier des charges §10) :

| Table | Contenu |
|---|---|
| `users` | compte : e-mail, mot de passe haché, rôle (`learner`, `instructor`, `coordinator`, `admin`), statut (`active`, `suspended`), plan, quota propre, date d’acceptation des conditions |
| `profiles` | profil académique : catégorie, discipline, établissement, faculté, objectifs, format préféré, niveau déclaré, préférences de notifications |
| `sessions`, `email_tokens` | sessions (seul le hachage du jeton est stocké), liens de confirmation et de réinitialisation |
| `organizations`, `memberships`, `invitations`, `org_terms`, `org_programs` | établissements, membres, invitations, glossaire propre, programmes de formation |
| `disciplines` | disciplines ajoutées par l’administration (en plus des disciplines intégrées) |
| `course_contents` | cours édités : brouillon, version publiée, archivage, validation |
| `lesson_progress`, `lesson_attempts` | progression par leçon et historique des exercices |
| `diagnostic_attempts`, `diagnostic_results` | tests en cours et résultats (avec le rapport détaillé) |
| `messages` | conversations avec les agents IA |
| `ai_interactions` | usage de l’IA hors conversations (corrections, évaluations) : **métadonnées uniquement** |
| `ai_feedback_reports` | signalements de réponses incorrectes ou inappropriées de l’IA |
| `notifications` | notifications et rappels |
| `audit_logs` | actions administratives sensibles |
| `platform_settings` | réglages (limites d’usage de l’IA, version du catalogue) |
| `direct_messages`, `calendar_events` | messagerie entre membres, calendrier |

Les cours du catalogue d’origine sont écrits dans `app/data/courses_*.py` ; une modification faite dans
l’administration est stockée dans `course_contents` et remplace la version d’origine une fois publiée.

Le schéma est géré par Alembic ; les migrations sont appliquées automatiquement au démarrage
(`alembic upgrade head` à la main ; `alembic revision --autogenerate -m "…"` pour en créer une).

## 4. API

Documentation interactive : `/docs` (Swagger) et `/redoc`. Résumé par domaine :

| Domaine | Points d’accès |
|---|---|
| Comptes | `POST /api/auth/register` (acceptation des conditions obligatoire), `/login`, `/logout`, `GET /api/auth/me`, confirmation d’e-mail, mot de passe oublié, `PUT /api/auth/password` |
| Profil et données | `GET/PUT /api/me/profile`, `GET /api/me/export`, `DELETE /api/me`, `GET /api/me/usage`, `GET /api/me/progress`, `GET /api/me/dashboard`, `GET/PUT /api/me/notification-preferences` |
| Catalogue | `GET /api/agents`, `/api/domains`, `/api/audiences`, `/api/profile-options`, `/api/models`, `/api/terms`, `/api/limits` |
| Test de positionnement | `POST /api/diagnostic/attempts`, `GET …/{id}`, `POST …/{id}/answer`, `POST …/{id}/production`, `GET/POST /api/me/diagnostics` |
| Parcours et cours | `GET /api/path`, `GET /api/courses`, `GET /api/courses/{id}`, `GET …/lessons/{lesson}`, `POST …/start`, `POST …/submit` |
| IA | `POST /api/chat`, `POST /api/chat/stream` (NDJSON : `meta`, `delta`…, `done` ou `error`), `POST /api/writing/correct`, `POST /api/ai-reports`, `DELETE /api/conversations/{id}` |
| Notifications | `GET /api/notifications`, `POST /api/notifications/{id}/read`, `POST /api/notifications/read-all` |
| Établissement | `/api/org`, `/api/org/members`, `/api/org/invitations`, `/api/org/terms`, `/api/invitations/{token}` |
| Coordination | `/api/org/programs`, `GET /api/org/report`, `GET /api/org/report.csv`, `POST /api/org/invite-emails` |
| Messagerie, calendrier | `/api/messages/…`, `/api/calendar/…` |
| Administration | `/api/admin/users`, `/stats`, `/plans`, `/organizations`, `/audit`, `/limits`, `/ai-usage`, `/reports`, `/errors`, `/disciplines`, `/announcements`, `/export/users.csv`, `/export/activity.csv`, `/content/…` |
| Supervision | `GET /healthz`, `GET /readyz`, `GET /api/health` |

## 5. Sécurité (cahier des charges §8)

- Mots de passe hachés avec **scrypt** ; sessions par cookie `HttpOnly`, `SameSite=Lax`, `Secure` en production ;
  seul le hachage du jeton de session est stocké.
- Limitation des tentatives de connexion (10 échecs en 15 minutes par e-mail).
- **Contrôle d’accès par rôle** (`require_roles`) côté serveur ; un compte suspendu est déconnecté partout.
- Validation des entrées par Pydantic ; échappement de tout le Markdown produit par l’IA avant affichage.
- En-têtes : Content-Security-Policy, X-Frame-Options, nosniff, Referrer-Policy, HSTS (Caddy).
- Les clés et jetons (Ollama, SMTP, base) sont des variables d’environnement côté serveur, jamais dans le code client.
- **Journal d’audit** des actions sensibles : rôles, suspensions, plans, quotas, contenus publiés, disciplines,
  annonces, exports, invitations.
- Données personnelles : export, suppression définitive, conservation limitée (voir le guide de déploiement).

## 6. Tests

```powershell
.venv\Scripts\python.exe -m pytest          # API : l’IA est simulée, base temporaire
cd frontend; npm test; npm run typecheck     # interface
```

L’intégration continue (`.github/workflows/ci.yml`) lance les tests de l’API, les migrations aller-retour sur
PostgreSQL, le typage, les tests et la construction de l’interface, puis construit l’image Docker.
