#!/usr/bin/env bash
# Installation de TeachInEnglish sur une VM Oracle Cloud (Ubuntu 24.04, ARM ou x86).
# Usage (sur le serveur) :  DOMAIN=app.exemple.dz ACME_EMAIL=vous@exemple.dz bash setup.sh
set -euo pipefail

: "${DOMAIN:?Définissez DOMAIN (ex. teachinenglish.mon-domaine.dz)}"
: "${ACME_EMAIL:?Définissez ACME_EMAIL (e-mail pour les certificats HTTPS)}"
REPO="${REPO:-https://github.com/solvarynlabs-spec/teachenglish-.git}"
DIR="${DIR:-$HOME/teachinenglish}"
MODEL="${MODEL:-qwen2.5:7b}"

echo "==> Paquets et Docker"
sudo apt-get update -y
sudo apt-get install -y ca-certificates curl git iptables-persistent
if ! command -v docker >/dev/null; then
  curl -fsSL https://get.docker.com | sudo sh
fi
sudo usermod -aG docker "$USER" || true

echo "==> Pare-feu de la VM : ouvrir 80 et 443 (les images Oracle bloquent tout sauf 22)"
for port in 80 443; do
  sudo iptables -C INPUT -p tcp --dport "$port" -j ACCEPT 2>/dev/null \
    || sudo iptables -I INPUT 6 -p tcp -m state --state NEW --dport "$port" -j ACCEPT
done
sudo netfilter-persistent save

echo "==> Code"
if [ -d "$DIR/.git" ]; then git -C "$DIR" pull --ff-only; else git clone "$REPO" "$DIR"; fi
cd "$DIR"

echo "==> Configuration (.env.production)"
if [ ! -f .env.production ]; then
  cp .env.production.example .env.production
  sed -i "s|^DOMAIN=.*|DOMAIN=$DOMAIN|; s|^ACME_EMAIL=.*|ACME_EMAIL=$ACME_EMAIL|" .env.production
  sed -i "s|^POSTGRES_PASSWORD=.*|POSTGRES_PASSWORD=$(openssl rand -hex 24)|" .env.production
  sed -i "s|^TIE_DEFAULT_MODEL=.*|TIE_DEFAULT_MODEL=$MODEL|" .env.production
  chmod 600 .env.production
fi

COMPOSE="sudo docker compose -f docker-compose.yml -f deploy/oracle/docker-compose.oracle.yml --env-file .env.production"
echo "==> Construction et démarrage (premier passage : 5 à 10 minutes)"
$COMPOSE up -d --build

echo "==> Modèle d'IA ($MODEL, environ 4,7 Go)"
$COMPOSE exec -T ollama ollama pull "$MODEL"

echo
echo "Terminé. Vérifiez : curl -s https://$DOMAIN/healthz"
echo "Premier administrateur (après avoir créé son compte sur le site) :"
echo "  $COMPOSE exec app python -m app.cli make-admin vous@exemple.dz"
