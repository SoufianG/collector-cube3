#!/usr/bin/env bash
# Démo sécurité P4 — même scénario contre Keycloak ou Auth0.
#
#   ./demo.sh token  <keycloak|auth0> <alice|bob|admin>   → affiche le jeton et ses claims décodés
#   ./demo.sh scenario <keycloak|auth0>                    → 401 / 403 / 201 sur le Service Annonces
#
# Variables lues dans keycloak/.env et auth0/.env (jamais dans Git).
# ANNONCES_URL : adresse du Service Annonces (défaut http://localhost:8080).
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
ANNONCES_URL="${ANNONCES_URL:-http://localhost:8080}"
ROLES_CLAIM="https://collector.shop/roles"

bold() { printf '\n\033[1m%s\033[0m\n' "$*"; }

load_provider() {
  case "$1" in
    keycloak)
      set -a; source "$DIR/keycloak/.env"; set +a
      KC_URL="${KC_URL:-http://localhost:8081}"
      ISSUER="$KC_URL/realms/collector"
      TOKEN_URL="$ISSUER/protocol/openid-connect/token"
      CLIENT_ID="collector-web"
      ;;
    auth0)
      set -a; source "$DIR/auth0/.env"; set +a
      ISSUER="https://$AUTH0_DOMAIN/"
      TOKEN_URL="https://$AUTH0_DOMAIN/oauth/token"
      CLIENT_ID="$AUTH0_CLIENT_ID"
      ;;
    *) echo "fournisseur inconnu : $1 (keycloak|auth0)" >&2; exit 2 ;;
  esac
}

password_of() {
  case "$1" in
    alice) echo "$ALICE_PASSWORD" ;;
    bob)   echo "$BOB_PASSWORD" ;;
    admin) echo "$ADMIN_PASSWORD" ;;
    *) echo "utilisateur inconnu : $1" >&2; exit 2 ;;
  esac
}

# Flux "password" (ROPC) : utilisé UNIQUEMENT pour la démo en terminal.
# L'application web utilise le flux authorization code + PKCE.
get_token() {
  local provider="$1" user="$2" pwd
  pwd="$(password_of "$user")"
  if [ "$provider" = keycloak ]; then
    curl -sf -X POST "$TOKEN_URL" \
      -d grant_type=password -d client_id="$CLIENT_ID" -d scope=openid \
      --data-urlencode username="$user" --data-urlencode password="$pwd" | jq -r .access_token
  else
    curl -sf -X POST "$TOKEN_URL" \
      -d grant_type=password -d client_id="$CLIENT_ID" -d audience=collector-api -d scope=openid \
      ${AUTH0_CLIENT_SECRET:+-d client_secret="$AUTH0_CLIENT_SECRET"} \
      --data-urlencode username="$user@collector.local" --data-urlencode password="$pwd" | jq -r .access_token
  fi
}

decode() {
  local p; p="$(cut -d. -f2 <<<"$1" | tr '_-' '/+')"
  while [ $(( ${#p} % 4 )) -ne 0 ]; do p="$p="; done
  base64 -d <<<"$p" 2>/dev/null | jq --arg c "$ROLES_CLAIM" \
    '{iss, aud, sub, azp, exp: (.exp|todate), roles: .[$c], scope}'
}

call() { # méthode chemin [jeton] → affiche le code HTTP
  local code
  code=$(curl -s -o /tmp/annonces-$$.json -w '%{http_code}' -X "$1" "$ANNONCES_URL$2" \
    -H 'Content-Type: application/json' ${3:+-H "Authorization: Bearer $3"} \
    ${4:+-d "$4"})
  echo "→ HTTP $code  $(head -c 200 /tmp/annonces-$$.json 2>/dev/null)"; rm -f /tmp/annonces-$$.json
}

cmd="${1:-}"; provider="${2:-keycloak}"
load_provider "$provider"
case "$cmd" in
  token)
    t="$(get_token "$provider" "${3:-bob}")"
    echo "$t"; bold "Claims utiles"; decode "$t" ;;
  scenario)
    body='{"title":"Figurine Boba Fett 1979","price":250}'
    bold "1. Catalogue public, sans jeton (F5)";          call GET  /api/annonces
    bold "2. Publier une annonce sans jeton";             call POST /api/annonces "" "$body"
    bold "3. alice (acheteur) publie une annonce";        call POST /api/annonces "$(get_token "$provider" alice)" "$body"
    bold "4. bob (acheteur + vendeur) publie une annonce"; tb="$(get_token "$provider" bob)"; call POST /api/annonces "$tb" "$body"
    bold "5. Jeton de bob décodé ($provider)";            decode "$tb" ;;
  *) sed -n '2,8p' "$0"; exit 1 ;;
esac
