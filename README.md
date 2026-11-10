# TeachInEnglish — l’anglais pédagogique et académique

Plateforme d’apprentissage de l’anglais assistée par l’IA pour les **enseignants, enseignants-chercheurs, doctorants et
étudiants** de l’enseignement supérieur algérien : enseigner, publier et communiquer en anglais dans sa discipline.

## Fonctionnalités

- **Comptes et profil** : inscription avec acceptation des conditions, confirmation d’e-mail, profil académique
  (catégorie, discipline, établissement, objectifs).
- **Test de niveau adaptatif** : compréhension, vocabulaire, grammaire, et expression écrite/orale évaluées par l’IA.
  Le résultat est un niveau CECRL **indicatif**.
- **Parcours personnalisé et cours** : leçons, exemples, exercices corrigés, progression enregistrée.
- **6 agents IA** : Speaking 3D, Expliquer, Séance amphi, Simulateur d’enseignement, Recherche & publication, Quiz.
- **Correction de texte** expliquée, avec acceptation ou refus de chaque correction.
- **Bibliothèque terminologique** FR ↔ EN, messagerie, calendrier, notifications et rappels.
- **Établissements** : membres, invitations, glossaire propre ; espace **coordinateur** (programmes, rapports
  agrégés, CSV).
- **Administration** : rôles (apprenant, formateur, coordinateur, administrateur), contenus, disciplines, limites
  de l’IA, signalements, annonces, exports et journal d’audit.
- Interface **FR / EN**, données personnelles exportables et supprimables.

## Démarrage rapide (Windows)

Prérequis : Python 3.12+, Node.js 22+, [Ollama](https://ollama.com).

```powershell
ollama pull qwen2.5:7b
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
copy .env.example .env
.venv\Scripts\python.exe -m uvicorn main:app --port 8010
```

Dans un second terminal :

```powershell
cd frontend; npm install; npm run dev
```

Ouvrez http://localhost:5173, créez votre compte, puis donnez-vous les droits d’administration :

```powershell
.venv\Scripts\python.exe -m app.cli make-admin votre@email.dz
```

Tests : `.venv\Scripts\python.exe -m pytest`, puis `cd frontend; npm test; npm run typecheck`.

## Documentation

| Document | Contenu |
|---|---|
| [docs/architecture.md](docs/architecture.md) | architecture, organisation du code, modèle de données, API, sécurité, tests |
| [docs/ia.md](docs/ia.md) | intégration et configuration de l’IA, les 6 agents, évaluation, limites, confidentialité |
| [docs/guide-utilisateur.md](docs/guide-utilisateur.md) | guide de l’apprenant |
| [docs/guide-administrateur.md](docs/guide-administrateur.md) | administrateurs, formateurs, coordinateurs |
| [docs/deploiement.md](docs/deploiement.md) | mise en production (Docker, Caddy, serveur GPU), variables, sauvegardes, supervision |

L’API est documentée de façon interactive sur `/docs` une fois le serveur lancé.

## Technologies

React 19 + TypeScript + Vite · FastAPI + SQLAlchemy + Alembic · PostgreSQL (SQLite en développement) ·
Ollama (`qwen2.5:7b`) · Docker Compose + Caddy.
