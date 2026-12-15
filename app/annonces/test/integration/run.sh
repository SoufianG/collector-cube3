#!/bin/sh
# Étape test-integration (contrat C4), IDENTIQUE dans GitHub Actions et GitLab CI.
# Monte l'environnement avec Docker, lance les tests d'intégration puis le DAST de base (ZAP).
#
#   IMAGE=collector-annonces:<tag> sh app/annonces/test/integration/run.sh
#
# Variables :
#   IMAGE        image du Service Annonces à tester (obligatoire)
#   DOCKER_ADDR  adresse où les ports publiés sont joignables : localhost (défaut, GitHub, poste local)
#                ou « docker » (GitLab : les conteneurs tournent dans le service Docker-in-Docker)
#
# Conteneurs (réseau collector-it) :
#   keycloak       Keycloak réel + realm « collector » de P4         → port 8081
#   annonces-kc    service relié à Keycloak                          → port 8080
#   mock-oidc      faux émetteur qui fabrique des jetons piégés      → port 9000
#   annonces-mock  service relié à mock-oidc                         → port 8082
#   zap            OWASP ZAP, scan passif de annonces-kc
#
# Aucun secret : les mots de passe des utilisateurs de démo sont générés à chaque exécution.

set -eu

: "${IMAGE:?IMAGE (image du Service Annonces) obligatoire}"
ADDR="${DOCKER_ADDR:-localhost}"
KEYCLOAK_IMAGE="${KEYCLOAK_IMAGE:-quay.io/keycloak/keycloak:26.4}"
ZAP_IMAGE="${ZAP_IMAGE:-ghcr.io/zaproxy/zaproxy:2.16.1}"
NET=collector-it

HERE="$(cd "$(dirname "$0")" && pwd)"
APP_DIR="$(cd "$HERE/../.." && pwd)"
REALM_FILE="$APP_DIR/../../demos/securite/keycloak/realm-collector.json"
REPORTS="$APP_DIR/reports"
mkdir -p "$REPORTS"

# Mot de passe jetable conforme à la politique du realm (12 car., majuscule, minuscule, chiffre).
rand_password() { printf 'Ci%sA1' "$(head -c 12 /dev/urandom | od -An -tx1 | tr -d ' \n')"; }
ALICE_PASSWORD="$(rand_password)"
BOB_PASSWORD="$(rand_password)"
ADMIN_PASSWORD="$(rand_password)"
export ALICE_PASSWORD BOB_PASSWORD ADMIN_PASSWORD

on_exit() {
  rc=$?
  if [ "$rc" -ne 0 ]; then
    for c in keycloak annonces-kc mock-oidc annonces-mock; do
      echo "----- journaux de $c"
      docker logs --tail 60 "$c" 2>&1 || true
    done
  fi
  exit "$rc"
}
trap on_exit EXIT

wait_for() { # url, nombre d'essais (2 s chacun)
  i=0
  until curl -fsS -o /dev/null "$1"; do
    i=$((i + 1))
    if [ "$i" -ge "$2" ]; then echo "Délai dépassé : $1"; return 1; fi
    sleep 2
  done
  echo "Prêt : $1"
}

echo "== 1. Démarrage de l'environnement"
docker network create "$NET" >/dev/null

# Keycloak : « hostname » fixé pour que le claim iss vaille toujours http://keycloak:8080/realms/collector,
# que le jeton soit demandé depuis le runner (localhost/docker) ou depuis le réseau Docker.
# Le realm est copié avec « docker cp » : les montages de fichiers ne marchent pas en Docker-in-Docker.
docker create --name keycloak --network "$NET" -p 8081:8080 \
  -e KC_BOOTSTRAP_ADMIN_USERNAME=kcadmin -e KC_BOOTSTRAP_ADMIN_PASSWORD="$(rand_password)" \
  -e ALICE_PASSWORD -e BOB_PASSWORD -e ADMIN_PASSWORD \
  "$KEYCLOAK_IMAGE" start-dev --import-realm --hostname=http://keycloak:8080 >/dev/null
REALM_TMP="$(mktemp -d)"
cp "$REALM_FILE" "$REALM_TMP/realm-collector.json"
# mktemp crée un dossier en 700 ; docker cp le reproduit (propriétaire root) : Keycloak (UID 1000) ne pourrait pas le lire.
chmod 755 "$REALM_TMP"
chmod 644 "$REALM_TMP/realm-collector.json"
docker cp "$REALM_TMP/." keycloak:/opt/keycloak/data/import
docker start keycloak >/dev/null

docker build -q -t mock-oidc "$HERE/../mock-oidc" >/dev/null
docker run -d --name mock-oidc --network "$NET" -p 9000:9000 -e ISSUER=http://mock-oidc:9000 mock-oidc >/dev/null
docker run -d --name annonces-mock --network "$NET" -p 8082:8080 \
  -e OIDC_ISSUER_URL=http://mock-oidc:9000 -e OIDC_AUDIENCE=collector-api "$IMAGE" >/dev/null

wait_for "http://$ADDR:8081/realms/collector/.well-known/openid-configuration" 90
docker run -d --name annonces-kc --network "$NET" -p 8080:8080 \
  -e OIDC_ISSUER_URL=http://keycloak:8080/realms/collector -e OIDC_AUDIENCE=collector-api "$IMAGE" >/dev/null
wait_for "http://$ADDR:8080/health" 30
wait_for "http://$ADDR:8082/health" 30

echo "== 2. Tests d'intégration (Keycloak réel + jetons piégés)"
cd "$APP_DIR"
BASE_URL_KEYCLOAK="http://$ADDR:8080" KEYCLOAK_URL="http://$ADDR:8081" \
BASE_URL_MOCK="http://$ADDR:8082" OIDC_MOCK_URL="http://$ADDR:9000" \
  npm run test:integration

echo "== 3. DAST de base : scan passif OWASP ZAP"
# Volume nommé + docker cp : fonctionne aussi en Docker-in-Docker. -I : les avertissements ne font pas
# échouer ZAP, c'est zap-gate.mjs qui applique le seuil de la politique (alerte haute = échec).
docker volume create zap-wrk >/dev/null
# Le volume neuf appartient à root : on l'ouvre en écriture à l'utilisateur « zap » de l'image.
docker run --rm -u 0 -v zap-wrk:/zap/wrk --entrypoint chmod "$ZAP_IMAGE" 777 /zap/wrk
docker run --name zap --network "$NET" -v zap-wrk:/zap/wrk "$ZAP_IMAGE" \
  zap-baseline.py -t http://annonces-kc:8080/api/annonces -J zap-report.json -I || true
docker cp zap:/zap/wrk/zap-report.json "$REPORTS/zap-report.json"
node "$HERE/zap-gate.mjs" "$REPORTS/zap-report.json"
