# Déploiement et exploitation

Cahier des charges : livrable 9 et §9.

## 1. Poste de développement (Windows)

Prérequis : Python 3.12+, Node.js 22+, [Ollama](https://ollama.com).

```powershell
ollama pull qwen2.5:7b
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
copy .env.example .env
.venv\Scripts\python.exe -m uvicorn main:app --port 8010      # API (migrations appliquées au démarrage)
cd frontend; npm install; npm run dev                         # interface : http://localhost:5173
```

L’interface de développement transmet `/api` à l’API (`TIE_BACKEND_URL`, par défaut `http://127.0.0.1:8010`).
Elle écoute aussi sur le réseau local : depuis un téléphone, ouvrez `http://<adresse-IP-du-PC>:5173` (autorisez
Node.js dans le pare-feu Windows). La dictée vocale demande HTTPS hors `localhost`.

## 1 bis. Hébergement gratuit (en service) : Hostinger + Render + Neon + Groq

C’est la configuration actuelle de `https://teachinenglish.solvaryncareerdz.com` :

| Rôle | Service | Configuration |
|---|---|---|
| Interface + relais `/api` | Hostinger, hébergement Node.js | `frontend/server.mjs` (`npm start`), déployé à chaque `git push` ; variable `BACKEND_URL` |
| API Python | Render, offre gratuite (Francfort) | `render.yaml` (Docker) ; secrets saisis dans Render > Environment |
| Base de données | Neon, offre gratuite (Francfort) | adresse `postgresql://…` dans `TIE_DATABASE_URL` (acceptée telle quelle) |
| IA | Groq, offre gratuite | `TIE_LLM_PROVIDER=groq`, `TIE_LLM_API_KEY`, `TIE_DEFAULT_MODEL=openai/gpt-oss-120b` |

Le navigateur ne parle qu’au domaine Hostinger : le relais transmet `/api`, `/static`, `/healthz`… à Render sans mise en
tampon (réponses de l’IA en flux) ; les cookies de session et la connexion Google restent sur le domaine public.

Limites de l’offre gratuite : l’API Render se met en veille après 15 minutes sans visite (premier chargement
d’environ 30 secondes) ; Groq limite le nombre de requêtes par minute et par jour.

Premier administrateur : créer son compte sur le site, puis, depuis un poste ayant le code et l’adresse Neon :

```powershell
$env:TIE_DATABASE_URL="postgresql://…neon.tech/neondb?sslmode=require"; .venv\Scripts\python.exe -m app.cli make-admin vous@exemple.dz
```

## 2. Production : architecture

- **VPS** (2 vCPU, 4 Go de RAM suffisent) : Caddy (HTTPS automatique) → application → PostgreSQL, via
  `docker-compose.yml`. L’image Docker construit l’interface et la sert avec l’API.
- **Serveur GPU** (≥ 8 Go de VRAM pour `qwen2.5:7b`) : Ollama derrière Caddy avec un jeton, via
  `deploy/ollama-gpu/docker-compose.yml`. Prérequis : pilote NVIDIA et NVIDIA Container Toolkit.

## 3. Mise en service

Sur le serveur GPU :

```bash
export OLLAMA_DOMAIN=gpu.mon-domaine.dz OLLAMA_API_KEY=$(openssl rand -hex 32)
cd deploy/ollama-gpu && docker compose up -d
docker compose exec ollama ollama pull qwen2.5:7b
```

Sur le VPS (DNS du domaine pointant vers lui, ports 80 et 443 ouverts) :

```bash
cp .env.production.example .env.production      # remplir DOMAIN, POSTGRES_PASSWORD, TIE_OLLAMA_*, SMTP
docker compose --env-file .env.production up -d --build
# créer son compte sur https://<domaine>, puis :
docker compose --env-file .env.production exec app python -m app.cli make-admin vous@universite.dz
```

## 4. Variables d’environnement

| Variable | Rôle |
|---|---|
| `DOMAIN`, `ACME_EMAIL` | domaine public et e-mail Let’s Encrypt |
| `POSTGRES_PASSWORD` | mot de passe de la base (`openssl rand -hex 24`) |
| `TIE_DATABASE_URL` / `TIE_DB_PATH` | base PostgreSQL (fixée par Compose) / fichier SQLite en développement |
| `TIE_OLLAMA_HOST`, `TIE_OLLAMA_API_KEY`, `TIE_OLLAMA_TIMEOUT`, `TIE_DEFAULT_MODEL` | IA (voir [ia.md](ia.md)) |
| `TIE_PUBLIC_URL` | adresse utilisée dans les liens des e-mails |
| `TIE_SMTP_HOST`, `_PORT`, `_USER`, `_PASSWORD`, `_FROM`, `_STARTTLS`, `_SSL` | envoi des e-mails ; sans `TIE_SMTP_HOST`, les e-mails sont écrits dans le journal |
| `TIE_CONTACT_EMAIL` | destinataire du formulaire de contact |
| `TIE_GOOGLE_CLIENT_ID`, `TIE_GOOGLE_CLIENT_SECRET` | connexion avec Google (voir §4 bis) |
| `TIE_COOKIE_SECURE` | `true` derrière HTTPS |
| `TIE_SESSION_DAYS` | durée des sessions (30 jours) |
| `TIE_GUEST_DAILY_MESSAGES` | messages par jour pour un invité |
| `TIE_GUEST_RETENTION_DAYS`, `TIE_ATTEMPT_RETENTION_DAYS` | conservation des données invitées et des tests non terminés (30 jours) |
| `TIE_LOG_LEVEL`, `TIE_LOG_FORMAT` | niveau des journaux ; `json` en production |

Ne versionnez jamais `.env` ni `.env.production` remplis.

## 4 bis. Connexion avec Google

Le bouton « Continuer avec Google » n’apparaît que si `TIE_GOOGLE_CLIENT_ID` et `TIE_GOOGLE_CLIENT_SECRET` sont définis.

1. Ouvrez [Google Cloud Console](https://console.cloud.google.com/) et créez (ou choisissez) un projet.
2. **API et services > Écran de consentement OAuth** : type « Externe », nom de l’application, e-mail d’assistance,
   domaine autorisé (`mon-domaine.dz`), liens vers `/confidentialite` et `/conditions`. Portées : `openid`, `email`,
   `profile`. Publiez l’application (sinon seuls les « utilisateurs test » ajoutés peuvent se connecter).
3. **Identifiants > Créer des identifiants > ID client OAuth** : type « Application Web ».
   URI de redirection autorisés :
   - production : `https://<DOMAIN>/api/auth/google/callback`
   - développement : `http://localhost:5173/api/auth/google/callback` (avec `TIE_PUBLIC_URL=http://localhost:5173`)
4. Copiez l’ID client et le code secret dans `TIE_GOOGLE_CLIENT_ID` et `TIE_GOOGLE_CLIENT_SECRET`, puis redémarrez.

Fonctionnement : le serveur échange le code de Google contre un jeton d’identité, vérifie l’émetteur, le destinataire,
l’expiration et que l’adresse e-mail est confirmée par Google. Une adresse déjà inscrite se connecte à son compte
existant ; sinon un compte est créé (adresse confirmée, conditions acceptées au clic). Google n’accepte pas une
adresse IP du réseau local comme URI de redirection : testez sur `localhost` ou sur le domaine en HTTPS.

## 5. Sauvegarde et restauration

```bash
# sauvegarde quotidienne (cron), à copier hors du serveur
docker compose --env-file .env.production exec -T db pg_dump -U teachinenglish -Fc teachinenglish > tie-$(date +%F).dump
# restauration
docker compose --env-file .env.production exec -T db pg_restore -U teachinenglish -d teachinenglish --clean < tie-AAAA-MM-JJ.dump
```

Testez une restauration au moins une fois par trimestre. Les modèles Ollama se retéléchargent : pas besoin de les
sauvegarder.

## 6. Mise à jour

```bash
git pull
docker compose --env-file .env.production up -d --build     # migrations appliquées au démarrage
```

Faites une sauvegarde juste avant. En cas de problème : revenez au commit précédent et restaurez la sauvegarde.

## 7. Supervision

- `GET /healthz` : l’application répond ; `GET /readyz` : la base répond (échec sinon) et l’état d’Ollama est indiqué
  sans faire échouer la sonde (à brancher sur un
  service de surveillance externe).
- Journaux : `docker compose logs -f app` (format JSON, une ligne par requête, sans données personnelles).
- Dans l’application : Administration > Erreurs et exports, et IA et quotas.

## 8. Conservation des données

Une purge s’exécute automatiquement toutes les 24 h (`TIE_PURGE_INTERVAL_HOURS`, 0 pour la désactiver) : données invitées, tests non terminés, sessions et liens expirés.
Elle peut être lancée à la main avec `python -m app.cli purge`. Les comptes supprimés le sont immédiatement et
définitivement.

## 9. Liste de contrôle de sécurité

- [ ] HTTPS actif (Caddy) et `TIE_COOKIE_SECURE=true`.
- [ ] Mot de passe PostgreSQL long et aléatoire ; base non exposée (aucun port publié).
- [ ] Ollama joignable seulement par Caddy, avec jeton ; jeton identique dans `TIE_OLLAMA_API_KEY`.
- [ ] Pare-feu : seuls 22, 80 et 443 ouverts ; connexion SSH par clé.
- [ ] Sauvegardes chiffrées et stockées hors du serveur.
- [ ] Mises à jour du système et des images Docker régulières.
- [ ] Peu d’administrateurs ; journal d’audit relu régulièrement.

## 10. Limite connue

L’application doit tourner en **un seul processus** : les tentatives de connexion, le quota des invités et la liste
des erreurs récentes sont gardés en mémoire. Pour plusieurs processus ou serveurs, il faudrait les déplacer dans une
base partagée (Redis par exemple).
