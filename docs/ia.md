# Intégration et configuration de l’IA

Cahier des charges : livrable 6 et §5 (exigences sur l’intelligence artificielle).

## 1. Principe

La plateforme n’entraîne aucun modèle : elle utilise un **modèle de langage existant**, servi par **Ollama**, sur un
serveur que vous contrôlez (local ou serveur GPU). Toutes les requêtes passent par l’API de la plateforme, qui joue le
rôle de **couche d’orchestration** (§5.1) : elle vérifie les droits et les quotas, construit le prompt, appelle le
modèle et contrôle sa réponse. Le navigateur n’a jamais accès au modèle ni à ses identifiants.

| Service (§5.1) | Réalisation |
|---|---|
| Modèle de langage | Ollama, modèle `qwen2.5:7b` par défaut (`TIE_DEFAULT_MODEL`) |
| Reconnaissance vocale | API Web Speech du navigateur (Chrome, Edge) : seule la transcription est envoyée |
| Synthèse vocale | API Web Speech du navigateur |
| Recherche dans les contenus | glossaires de la discipline et de l’établissement injectés dans le prompt |
| Personnalisation | `app/services/learning_path.py` (parcours) et niveau mesuré par le test |
| Évaluation | grilles de notation imposées au modèle (test, correction, simulateur), réponses validées par le serveur |
| Orchestration | `app/api/routers/chat.py`, `writing.py`, `diagnostic.py` |

## 2. Configuration

| Variable | Rôle |
|---|---|
| `TIE_OLLAMA_HOST` | adresse d’Ollama (vide : `http://127.0.0.1:11434`) |
| `TIE_OLLAMA_API_KEY` | jeton `Bearer` envoyé au proxy qui protège le serveur GPU |
| `TIE_OLLAMA_TIMEOUT` | délai maximal d’une réponse, en secondes (180 par défaut) |
| `TIE_DEFAULT_MODEL` | modèle utilisé (doit être installé : `ollama pull <modèle>`) |

Changer de modèle : installez-le (`ollama pull qwen2.5:14b` par exemple), puis modifiez `TIE_DEFAULT_MODEL` et
redémarrez l’application. Un modèle plus grand corrige et évalue mieux mais demande plus de mémoire GPU.

Utiliser une API externe compatible OpenAI (Groq, gratuit dans une limite d’usage ; OpenRouter…) :

```
TIE_LLM_PROVIDER=groq
TIE_LLM_API_KEY=gsk_...                       # clé créée sur https://console.groq.com
TIE_DEFAULT_MODEL=openai/gpt-oss-120b         # un modèle listé par GET /api/models
```

`app/services/llm.py` contient les deux clients (`LLMClient` pour Ollama, `OpenAICompatibleClient` pour les API
compatibles OpenAI) ; `get_llm_client()` choisit selon `TIE_LLM_PROVIDER`. Avec un fournisseur externe, les textes des
utilisateurs lui sont transmis : la page Confidentialité et la page d’accueil l’indiquent automatiquement
(`ai_provider` dans `GET /api/limits`). Le serveur n’a alors plus besoin de GPU ni de 8 Go de mémoire.

## 3. Les 6 agents

Définis dans `app/services/agents.py` (dictionnaire `AGENTS`). Chaque prompt système contient la mission de la
plateforme, la discipline et le profil de l’apprenant, ainsi que les termes du glossaire de la discipline et de
l’établissement.

| Agent | Usage |
|---|---|
| Speaking 3D | pratique orale (réponses lues à voix haute), prononciation |
| Expliquer | grammaire, vocabulaire, faux amis, traductions, fiches de révision |
| Séance amphi | préparation de cours et de TD en anglais |
| Simulateur d’enseignement | un étudiant virtuel pose une question ; la réponse est notée de 1 à 5 sur six critères (§4.10) |
| Recherche & publication | abstract, article, soutenance, conférence |
| Quiz | exercices corrigés |

Les anciens identifiants d’agents (12 agents avant novembre 2026) sont redirigés vers l’agent le plus proche
(`LEGACY_AGENTS`).

Modifier un agent : changez son texte dans `AGENTS`, relancez les tests (`pytest tests/test_chat.py`) puis testez
avec le vrai modèle. Les petits modèles respectent mal les consignes floues : donnez des règles explicites et un format
de réponse précis (voir le simulateur).

## 4. Fonctions évaluées par l’IA

| Fonction | Fichier | Garde-fous |
|---|---|---|
| Expression écrite et orale du test | `app/services/diagnostic.py` | réponse JSON imposée ; niveaux CECRL vérifiés ; réponse inexploitable → erreur, jamais de note inventée ; épreuve facultative |
| Correction de texte | `app/services/writing.py` | seules les corrections retrouvées dans le texte sont gardées ; réécritures découpées mot à mot ; l’apprenant accepte ou refuse chaque correction ; le texte n’est pas stocké |
| Simulateur d’enseignement | prompt `simulateur` | tour de parole strict ; l’exactitude scientifique n’est pas jugée sans référence |

Les résultats sont toujours présentés comme des **estimations** (§4.4) et marqués « générés par l’IA » (§4.7).

## 5. Qualité et fiabilité (§5.4)

- **Signalements** : un bouton « Signaler » accompagne les réponses des agents, les corrections et les retours du test.
  Les formateurs et administrateurs les traitent dans Administration > Signalements.
- **Relecture des contenus** : les cours sont validés et publiés par un formateur ou un administrateur.
- **Supervision** : Administration > IA et quotas (usage par jour et par type, comptes les plus actifs) et
  Administration > Erreurs et exports (erreurs serveur récentes).
- **Tests automatiques** : le modèle est simulé ; les tests vérifient les prompts, l’analyse des réponses et les cas
  d’erreur. Testez chaque changement de prompt ou de modèle avec le vrai modèle sur plusieurs disciplines et niveaux.

## 6. Limites d’usage (§5.5)

Réglables dans Administration > IA et quotas (stockées dans `platform_settings`) :

- requêtes IA par jour pour chaque plan, pour les invités, par établissement et par compte (quota propre) ;
- nombre de corrections de texte par jour et longueur maximale d’un texte ;
- durée maximale d’une dictée vocale.

Le quota compte les messages aux agents et les corrections de texte ; l’évaluation du test de positionnement n’est pas
décomptée. Une requête qui échoue côté IA n’est pas décomptée.

## 7. Données envoyées au modèle

Sont envoyés : le message de l’apprenant, l’historique récent de la conversation (12 messages), son profil (catégorie,
discipline) et les termes de glossaire pertinents ; pour la correction et le test, le texte ou la transcription.
Ne sont pas envoyés : l’e-mail, le nom, l’audio. Rien n’est utilisé pour entraîner un modèle (§8.1).
