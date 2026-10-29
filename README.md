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

## API principale

- `POST /api/chat` — réponse complète en JSON
- `POST /api/chat/stream` — même requête, réponse en NDJSON : `meta`, puis des `delta`, puis `done` (ou `error`)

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
| `TIE_OLLAMA_HOST` | *(défaut Ollama)* | URL du serveur Ollama |

## Structure

```
app/
├── main.py              # create_app() : montage statique + routeurs
├── core/config.py       # paramètres (.env / variables d'environnement)
├── db.py                # stockage SQLite des conversations
├── api/routers/         # health, catalog (agents/domaines/profils), terms, chat
├── schemas/chat.py      # modèles Pydantic requête / réponse
├── services/agents.py   # agents et construction du prompt système
├── services/llm.py      # client Ollama (injecté comme dépendance)
└── data/terminology.py  # glossaires FR ↔ EN
static/                  # frontend (HTML/CSS/JS)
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

- Conversations locales dans `teachinenglish.db`.
- Profil parcours stocké dans `localStorage` (`teachinenglish_profile`).
- Prototype de développement : pas d’auth, ne pas exposer tel quel sur Internet.
- Les définitions IA peuvent être incorrectes : vérifier les termes critiques.
