# TeachInEnglish — anglais pédagogique universitaire

Prototype local pour **enseignants-chercheurs, professeurs d’université et doctorants algériens** qui passent du français (ou de l’arabe) vers l’anglais afin de :

- dispenser des cours magistraux et animer des TD/TP ;
- maîtriser le vocabulaire scientifique par discipline ;
- gérer les questions / débats en séance ;
- soutenir une thèse, présenter en conférence et rédiger des articles peer-reviewed.

Ce n’est **pas** de l’anglais généraliste (tourisme / business informel), mais de l’anglais didactique et académique de haut niveau.

## Parcours utilisateur

1. **Accueil** — mission, disciplines, étapes
2. **Profilage** — Professeur / Chercheur / Doctorant + discipline
3. **Diagnostic** — test rapide d’anglais didactique (8 questions)
4. **Feuille de route** — score, niveau CECRL indicatif, modules recommandés
5. **Espace de formation** — agents IA (réponses en streaming, mise en forme Markdown), oral 3D avec dictée vocale, glossaires FR↔EN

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

## API principale

- `POST /api/chat` — réponse complète en JSON
- `POST /api/chat/stream` — même requête, réponse en NDJSON : `meta`, puis des `delta`, puis `done` (ou `error`)
- `POST /api/auth/register` · `POST /api/auth/login` · `POST /api/auth/logout` · `GET /api/auth/me`
- `GET|PUT /api/me/profile` · `GET|POST /api/me/diagnostics` · `GET /api/me/progress`

## Prérequis

- Python installé
- Ollama installé et démarré
- Au moins un modèle (`qwen2.5:7b` ou `llama3.2:3b`)

## Lancer (Windows PowerShell)

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
ollama list
python -m uvicorn main:app --reload
```

- App : http://127.0.0.1:8000
- Docs API : http://127.0.0.1:8000/docs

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
├── api/routers/         # health, catalog, terms, chat, auth, me
├── schemas/             # modèles Pydantic requête / réponse
├── services/agents.py   # agents et construction du prompt système
├── services/auth.py     # comptes, sessions, limitation des tentatives
├── services/llm.py      # client Ollama (injecté comme dépendance)
└── data/terminology.py  # glossaires FR ↔ EN
migrations/              # Alembic
static/                  # frontend (HTML/CSS/JS ; account.js + account-ui.js pour le compte)
tests/                   # tests pytest (Ollama simulé, base temporaire)
```

Les fichiers racine `main.py`, `agents.py`, `database.py` et `terminology.py` sont conservés comme points d'entrée de compatibilité (`uvicorn main:app` fonctionne toujours).

## Tests

```powershell
pip install -r requirements-dev.txt
python -m pytest
```

Les tests n'appellent pas Ollama et n'écrivent pas dans `teachinenglish.db`.

## Profils & disciplines

Profils : professeur, chercheur, doctorant.

Disciplines : pédagogie/amphi, physique, médecine, génie, économie, biologie, informatique, NLP.

## Agents (espace formation)

Speaking 3D, Expliquer, Comparer, Traduire, Quiz, Corpus, Progression, Fiche, Séance amphi, Prononciation, NLP & Terminologie, Recherche & publication.

## Notes

- Données dans `teachinenglish.db` (SQLite) ; le `localStorage` (`teachinenglish_profile`) sert de cache / mode invité.
- Avant une mise en ligne : HTTPS + `TIE_COOKIE_SECURE=true`, PostgreSQL, et vérification d’e-mail / mot de passe oublié (pas encore implémentés).
- Les définitions IA peuvent être incorrectes : vérifier les termes critiques.
