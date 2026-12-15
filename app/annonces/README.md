# Service Annonces

Service de démo de Collector.shop (contrat **C1**, `docs/INTERFACES.md`). Propriétaire : **P2**.
Node.js 24 + Fastify, vérification des jetons OIDC avec `jose` (décision D-009).

## API

| Méthode | Route | Accès | Réponses |
|---|---|---|---|
| `GET` | `/health` | public | `200 {"status":"ok"}` |
| `GET` | `/api/annonces[?category=...]` | public (F5) | `200` liste JSON |
| `GET` | `/api/annonces/{id}` | public | `200`, `404` |
| `POST` | `/api/annonces` | rôle `vendeur` | `201` + `Location`, `400` (validation), `401`, `403`, `422` (contrôle automatique), `503` (serveur d'autorisation indisponible ou mal configuré) |
| `DELETE` | `/api/annonces/{id}` | rôle `admin` | `204`, `401`, `403`, `404` |

Corps d'un `POST` (identifiants en anglais, `CLAUDE.md` § 3). Seuls `title` et `price` sont obligatoires :

```json
{ "title": "Figurine Boba Fett 1979", "price": 250 }
{ "title": "Figurine Boba Fett 1979", "description": "Originale, bon état", "price": 250, "shippingCost": 9, "category": "figurines" }
```

Toutes les réponses portent des en-têtes de sécurité (`X-Content-Type-Options: nosniff`, `Cache-Control: no-store`,
`Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`, `X-Frame-Options: DENY`…), vérifiés par le DAST.

**Contrôle automatique avant mise en vente (F8, F11)** : une annonce dont le titre ou la description contient un e-mail
(même déguisé : « jean [at] gmail [dot] com ») ou un numéro de téléphone français est refusée en `422`,
car les échanges hors plateforme sont interdits. Les champs non prévus (ex. `seller`) sont ignorés :
le vendeur est toujours celui du jeton.

> **Architecture cible (D-008) :** cette règle appartient au composant **Contrôle des annonces** du **Service Confiance**,
> qui reçoit l’événement `AnnonceSoumise` et répond par `AnnonceValidée` ou `AnnonceRefusée`. Le service de démo
> l’embarque en appel synchrone pour rester autonome ; le module `src/rules.js` est isolé pour pouvoir être déplacé tel quel.

## Configuration

| Variable | Rôle | Défaut |
|---|---|---|
| `PORT` | port HTTP | `8080` |
| `OIDC_ISSUER_URL` | émetteur OIDC (Keycloak ou Auth0). **Obligatoire** sauf si `AUTH_DISABLED=true` | — |
| `OIDC_AUDIENCE` | audience attendue dans le jeton (`collector-api`) | non vérifiée si vide |
| `AUTH_DISABLED` | `true` = pas de vérification de jeton (local uniquement, un avertissement est journalisé) | `false` |
| `LOG_LEVEL` | niveau de journalisation | `info` |

Le service découvre les clés publiques via `{OIDC_ISSUER_URL}/.well-known/openid-configuration` : **passer de Keycloak
à Auth0 ne demande que de changer `OIDC_ISSUER_URL`**.

Vérifications d'un jeton, dans l'ordre du contrat C2 :
1. signature **RS256 uniquement** (`none`, HS256 et les autres algorithmes sont refusés), clé choisie par le `kid` ;
   JWKS rechargé si le `kid` est inconnu (rotation des clés), au plus une fois toutes les 30 s ;
2. `iss` **égal** à `OIDC_ISSUER_URL` (Auth0 : avec la barre finale) ; si le document de découverte annonce
   un autre émetteur, le service répond `503` et journalise l'erreur de configuration ;
3. `aud` contient `OIDC_AUDIENCE` ;
4. `exp` non dépassé (tolérance d'horloge 30 s) ;
5. rôle présent dans le **seul** claim `https://collector.shop/roles` (identique chez Keycloak et Auth0).

Pas de jeton ou jeton invalide → `401` (avec `WWW-Authenticate: Bearer`) ; jeton valide sans le rôle → `403`.

## Lancer en local

```bash
cd app/annonces
npm ci
# Sans serveur d'autorisation (PowerShell : $env:AUTH_DISABLED="true"; npm start)
AUTH_DISABLED=true npm start
curl http://localhost:8080/api/annonces
```

Avec Docker :

```bash
docker build -t collector-annonces app/annonces
docker run --rm -p 8080:8080 -e AUTH_DISABLED=true collector-annonces
```

## Tests

| Commande | Contenu |
|---|---|
| `npm run lint` | ESLint |
| `npm run test:unit` | tests unitaires et de routes (`fastify.inject`), couverture minimale 80 % des lignes et 70 % des branches |
| `npm run test:integration` | tests « boîte noire » contre l'image démarrée : scénario C2 avec un **vrai Keycloak** (`keycloak.test.js`) et jetons piégés (`oidc-attaques.test.js`) |
| `IMAGE=collector-annonces sh test/integration/run.sh` | monte tout l'environnement avec Docker (Keycloak + realm de P4, faux émetteur, 2 instances du service), lance les tests d'intégration puis le **DAST** OWASP ZAP. C'est exactement l'étape `test-integration` des deux pipelines |

Sans Docker, seule la suite des jetons piégés peut tourner (la suite Keycloak est alors ignorée) : `npm run mock-oidc`
dans un terminal (port 9000), puis `PORT=8082 OIDC_ISSUER_URL=http://localhost:9000 OIDC_AUDIENCE=collector-api npm start`
dans un deuxième, puis `npm run test:integration` dans un troisième.

`test/mock-oidc/` est un faux serveur d'autorisation (découverte, JWKS, jetons valides ou piégés : expirés, `alg=none`,
HS256 signé avec la clé publique, falsifiés, autre émetteur ou audience, rotation de clé) :
**il sert uniquement aux tests et ne doit jamais être déployé**.

## Fichiers

```
src/            code (app.js routes, auth.js OIDC, rules.js contrôle automatique, store.js stockage en mémoire)
test/unit/      tests unitaires
test/integration/ tests d'intégration (boîte noire), run.sh (environnement Docker), zap-gate.mjs (seuil DAST)
test/mock-oidc/ faux serveur OIDC pour les tests
k8s/ci-deploy.yaml manifeste utilisé par l'étape deploy-dev du pipeline (référence du cluster : k8s/, P3)
Dockerfile      image distroless, utilisateur non root (UID 65532)
```
