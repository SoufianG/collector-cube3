# Contrats entre les parties

> Ces contrats permettent de travailler **en parallèle** : chacun développe contre le contrat, pas contre le travail des autres.
> À figer au lancement. Toute modification passe par une PR validée par les parties concernées.

## C1 — Service de démo « Annonces » (P2 le produit → P3 le déploie → P4 le sécurise)

| Élément | Valeur |
|---|---|
| Rôle | Fonctionnalité métier minimale : lister et publier des annonces (articles) |
| Dossier | `app/annonces/` |
| Image Docker | `ghcr.io/<owner>/collector-annonces:<tag>` (tag = SHA court du commit, plus `latest` sur `main`) |
| Port HTTP | `8080` |
| Santé | `GET /health` → `200 {"status":"ok"}` (sondes liveness et readiness) |
| API publique | `GET /api/annonces` → liste JSON (sans authentification, catalogue public, F5) |
| API protégée | `POST /api/annonces` → nécessite un JWT avec le rôle `vendeur` |
| Corps du `POST` | JSON, identifiants en anglais : `title` (obligatoire, 3 à 120 car.), `price` (obligatoire, > 0), `description`, `shippingCost`, `category` (facultatifs). Champs inconnus ignorés ; le vendeur est celui du jeton. Ex. : `{"title":"Figurine Boba Fett 1979","price":250}` → `201` |
| API admin | `DELETE /api/annonces/{id}` → nécessite le rôle `admin` |
| Config par variables d'environnement | `OIDC_ISSUER_URL`, `OIDC_AUDIENCE`, `PORT` |

Tant que P4 n'est pas prêt, P2 peut démarrer le service avec `AUTH_DISABLED=true` (désactive uniquement la vérification du JWT).

## C2 — Authentification (P4 → P2, P3)

| Élément | Valeur |
|---|---|
| Protocole | OpenID Connect / OAuth 2.0, jetons JWT signés en RS256 |
| Keycloak — realm | `collector` |
| Keycloak — clients | `collector-web` (public, PKCE) · `collector-api` (bearer-only, audience) |
| Rôles (realm roles) | `acheteur`, `vendeur`, `admin` |
| Utilisateurs de démo | `alice` (acheteur), `bob` (acheteur + vendeur), `admin` (admin). Mots de passe dans `.env`, jamais dans Git. |
| Export de la configuration | `demos/securite/keycloak/realm-collector.json` (sans secrets) |
| Claim des rôles | `https://collector.shop/roles` (tableau de chaînes), **identique** chez Keycloak (mapper du client `collector-web`) et Auth0 (Action post-login) : le service lit ce seul claim |
| Émetteur Keycloak | local : `http://localhost:8081/realms/collector` · cluster : `http://auth.collector.local/realms/collector` |
| Émetteur Auth0 | `https://<tenant>.eu.auth0.com/` (avec la barre finale) |
| Algorithme | le service n'accepte que `RS256` (refuse `none` et `HS256`) ; clés lues via la découverte OIDC (`/.well-known/openid-configuration` → `jwks_uri`) |
| Auth0 | même nommage : API `collector-api`, rôles identiques, mappés dans le claim ci-dessus |

Le service de démo ne doit dépendre que de `OIDC_ISSUER_URL` : on passe de Keycloak à Auth0 sans toucher au code. C'est justement l'argument de la démo comparative.

**Pour P2 (Service Annonces) :**
- Vérifications obligatoires, dans l'ordre : signature RS256 (clé du JWKS selon le `kid`, recharger le JWKS si `kid` inconnu) → `iss` **égal** à `OIDC_ISSUER_URL` → `aud` contient `OIDC_AUDIENCE` (`collector-api`) → `exp` non dépassé → rôle dans `https://collector.shop/roles`.
- Réponses : pas de jeton ou jeton invalide → `401` ; jeton valide sans le rôle → `403`. `GET /api/annonces` et `GET /health` restent publics.
- Implémentation de référence, sans dépendance : `demos/securite/annonces-stub/server.mjs` (le framework de P2 aura sa propre bibliothèque JWT, mais les règles sont les mêmes).
- Tester sans attendre P4 : `cd demos/securite/keycloak && cp .env.example .env && docker compose up -d`, puis `../demo.sh token keycloak bob` (jeton) et `../demo.sh scenario keycloak` (attendu : 200 / 401 / 403 / 201 sur `localhost:8080`).
- Ces 4 cas sont de bons tests d'intégration pour l'étape `test-integration` (C4).

## C3 — Cluster (P3 → P2, P4)

| Élément | Valeur |
|---|---|
| Outil | Minikube (voir D-004) |
| Namespaces | `collector-dev` (démos applicatives), `collector-security` (Keycloak), `observability` (optionnel) ; `collector-dev` et `collector-security` en Pod Security **restricted** |
| Ingress | contrôleur NGINX ; hôtes `annonces.collector.local`, `auth.collector.local` |
| Manifestes | `k8s/base/` (communs) + `k8s/overlays/dev/` (Kustomize) |
| Démarrage | `k8s/README.md` : une seule suite de commandes pour monter le cluster de zéro (Minikube v1.39, Kubernetes 1.37, 3 Go) |
| Keycloak (fourni par P4) | Kustomize prêt dans `demos/securite/keycloak/` : `kubectl apply -k demos/securite/keycloak` (namespace `collector-security`, Deployment + Service + Ingress `auth.collector.local`). Le Secret `keycloak-secrets` est créé à part depuis `.env` (`kubectl -n collector-security create secret generic keycloak-secrets --from-env-file=demos/securite/keycloak/.env`), jamais versionné. P3 peut le référencer depuis `k8s/overlays/dev/`. |

**Résolution de `auth.collector.local` dans le cluster (fait par P3, 15/12) :** le claim `iss` des jetons vaut `http://auth.collector.local/realms/collector`, et le Service Annonces lit les clés sous ce même nom. `k8s/overlays/dev` crée un Service `auth-collector-local` vers Keycloak à **IP fixe `10.96.0.80`** (plage statique de Kubernetes, jamais attribuée automatiquement) et ajoute un `hostAliases` `auth.collector.local → 10.96.0.80` dans les Pods d'Annonces. Depuis le poste de démo, ajouter `<minikube ip> annonces.collector.local auth.collector.local` au fichier hosts (`k8s/README.md`). Vérifié : scénario 200 / 401 / 403 / 201 de `demos/securite/demo.sh` dans le cluster.

## C4 — Pipeline (P2 → P1, P4)

Étapes, dans cet ordre, **identiques dans les 2 outils CI/CD** pour que la comparaison soit honnête :

1. `lint` — qualité du code
2. `test-unit` — tests unitaires et couverture
3. `sast` — analyse statique de sécurité
4. `build` — image Docker
5. `scan-image` — scan de vulnérabilités de l'image
6. `test-integration` — service démarré et appels de l'API
7. `deploy-dev` — déploiement sur le cluster (ou simulé, voir P2)

P1 reprend ces noms dans le schéma DevSecOps ; P4 rattache ses contrôles de sécurité aux étapes 3, 5 et 7.

**Contrôles de sécurité par étape (P4 → P1, P2)** : tableau complet, seuils bloquants compris, dans `docs/livrables/P4-politique-securite.md` § 5, et en image dans `schemas/export/P4-politique-securite.png`. Bloquants : `test-unit` (tests 401/403), `sast` (SAST + SCA + secrets, gravité critique ou haute), `scan-image` (CVE critique ou haute corrigeable), `test-integration` (scénario OIDC + DAST de base), `deploy-dev` (manifestes conformes, images signées).

## C5 — Livrables pour le support (toutes → P1)

| Quoi | Où | Format |
|---|---|---|
| Contenu des slides | `presentation/slides/PX.md` | 1 section `##` par slide : titre, puces, schéma à insérer, notes orateur, durée |
| Schémas | `schemas/export/PX-*.png` | 1920 px de large minimum, fond blanc, palette de `CONVENTIONS.md` |
| Script de démo | `demos/.../README.md` § « Script de démo » | étapes minutées + plan B |

Date limite pour P1 : **fin du J5 à midi**.
