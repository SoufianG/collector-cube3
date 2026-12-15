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

## C3 — Cluster (P3 → P2, P4)

| Élément | Valeur |
|---|---|
| Outil | Minikube (voir D-004) |
| Namespaces | `collector-dev` (démos applicatives), `collector-security` (Keycloak), `observability` (optionnel) |
| Ingress | contrôleur NGINX ; hôtes `annonces.collector.local`, `auth.collector.local` |
| Manifestes | `k8s/base/` (communs) + `k8s/overlays/dev/` (Kustomize) |
| Démarrage | `k8s/README.md` : une seule suite de commandes pour monter le cluster de zéro |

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

## C5 — Livrables pour le support (toutes → P1)

| Quoi | Où | Format |
|---|---|---|
| Contenu des slides | `presentation/slides/PX.md` | 1 section `##` par slide : titre, puces, schéma à insérer, notes orateur, durée |
| Schémas | `schemas/export/PX-*.png` | 1920 px de large minimum, fond blanc, palette de `CONVENTIONS.md` |
| Script de démo | `demos/.../README.md` § « Script de démo » | étapes minutées + plan B |

Date limite pour P1 : **fin du J5 à midi**.
