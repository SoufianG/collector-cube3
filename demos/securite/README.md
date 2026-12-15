# Démo sécurité — Keycloak vs Auth0

Propriétaire : **P4** (Aurore). Décision : `docs/DECISIONS.md` D-003. Contrat : `docs/INTERFACES.md` § C2.
Comparaison rédigée : `docs/livrables/P4-comparaison-auth.md`.

**Ce que la démo prouve :** le Service Annonces ne fait confiance qu'à un **jeton JWT signé** ; il ne connaît ni les mots de passe ni le fournisseur. On passe de Keycloak (auto-hébergé) à Auth0 (SaaS) en changeant **une seule variable** (`OIDC_ISSUER_URL`) ; ce qui change vraiment, c'est **qui exploite le serveur d'autorisation** et ce que ça coûte.

## Contenu du dossier

| Fichier | Rôle |
|---|---|
| `keycloak/docker-compose.yml` | Keycloak 26 en local (port 8081, santé et métriques sur 9001) |
| `keycloak/realm-collector.json` | Realm `collector` : clients, rôles, utilisateurs de démo, politiques. **Sans secret** : les mots de passe sont des placeholders `${...}` résolus à l'import depuis `.env` |
| `keycloak/kustomization.yaml`, `keycloak/k8s/` | Déploiement sur le cluster Minikube (namespace `collector-security`, hôte `auth.collector.local`) |
| `auth0/README.md` | Procédure de configuration du tenant Auth0 (même nommage) |
| `auth0/action-roles.js` | Action Auth0 qui place les rôles dans le claim commun |
| `annonces-stub/server.mjs` | Stub du Service Annonces (contrat C1, zéro dépendance) : vérifie signature RS256, `iss`, `aud`, `exp`, rôle. Sert de référence pour P2 et de plan B |
| `demo.sh` | Obtient les jetons et joue le scénario 200 / 401 / 403 / 201 contre l'un ou l'autre fournisseur |

## Prérequis

- Docker Desktop démarré · Node ≥ 20 · `curl` · `jq`
- Ports libres : 8080 (Service Annonces), 8081 et 9001 (Keycloak)
- Pour Auth0 : un tenant configuré selon `auth0/README.md`

## Mise en place

### Keycloak (2 min)

```bash
cd demos/securite/keycloak
cp .env.example .env        # choisir les mots de passe (12 car., 1 maj., 1 chiffre)
docker compose up -d
curl -s localhost:9001/health/ready     # → "status": "UP" (≈ 30 s)
```

Console : http://localhost:8081/admin (compte `KC_BOOTSTRAP_ADMIN_*`), realm **collector**.

> Le realm n'est importé qu'au **premier** démarrage (stratégie `IGNORE_EXISTING`). Après une modification de `realm-collector.json` : `docker compose down && docker compose up -d` (H2 en mémoire du conteneur, rien n'est conservé).

### Auth0

Voir `auth0/README.md`, puis `cp auth0/.env.example auth0/.env` et le compléter.

### Service Annonces

**Pour la démo : le vrai service de P2** (`app/annonces/`, Node ≥ 24) :

```bash
cd app/annonces && npm ci
OIDC_ISSUER_URL=http://localhost:8081/realms/collector OIDC_AUDIENCE=collector-api npm start   # Keycloak
OIDC_ISSUER_URL=https://dev-cube-3.eu.auth0.com/ OIDC_AUDIENCE=collector-api npm start          # Auth0
```

**Plan B : le stub** (même contrat C1, mêmes codes HTTP, aucune dépendance) :

```bash
cd demos/securite
OIDC_ISSUER_URL=http://localhost:8081/realms/collector OIDC_AUDIENCE=collector-api node annonces-stub/server.mjs
```

### Kubernetes (cluster de P3)

```bash
cd demos/securite/keycloak
kubectl create namespace collector-security --dry-run=client -o yaml | kubectl apply -f -
kubectl -n collector-security create secret generic keycloak-secrets --from-env-file=.env
kubectl apply -k .
kubectl -n collector-security rollout status deploy/keycloak
# émetteur : http://auth.collector.local/realms/collector (ajouter auth.collector.local dans /etc/hosts → IP de minikube)
```

> Point d'attention pour P3 : dans le cluster, le Service Annonces doit joindre l'émetteur **sous le même nom** que celui du claim `iss` (`auth.collector.local`). Prévoir une entrée DNS interne ou `hostAliases` vers l'Ingress.

## Résultat attendu

```
1. Catalogue public, sans jeton (F5)          → HTTP 200
2. Publier une annonce sans jeton             → HTTP 401  jeton absent
3. alice (acheteur) publie une annonce        → HTTP 403  rôle "vendeur" requis
4. bob (acheteur + vendeur) publie une annonce → HTTP 201
5. Jeton de bob décodé                         → iss, aud = collector-api, roles, exp (+5 min)
```

Testé le 15/12 avec Keycloak 26.4 et Auth0, sur le **vrai Service Annonces de P2** et sur le stub (corps du `POST` conforme à C1 : `title`, `price`). Également vérifié : `DELETE` par `alice` → 403, par `admin` → 204 ; jeton dont le contenu a été modifié (rôle ajouté) → 401 « signature invalide ».

## Script de démo (≈ 3 min 30)

Préparation avant de passer : Keycloak démarré, stub ou service lancé, console Keycloak et console Auth0 ouvertes et connectées, terminal en grande police, `jwt.io` **non** utilisé (on ne colle pas de jeton dans un site tiers : on décode en local).

| Temps | Action | Ce que l'on dit |
|---|---|---|
| 0:00 | Schéma OIDC (slide) | « Le service ne voit jamais un mot de passe. Il reçoit un jeton signé par le serveur d'autorisation et vérifie 4 choses : signature, émetteur, audience, expiration. Puis le rôle. » |
| 0:20 | `./demo.sh scenario keycloak` | Commenter ligne par ligne : catalogue public 200 (F5), sans jeton 401 (**authentification**), alice 403 (**autorisation** : authentifiée mais pas vendeuse), bob 201. |
| 1:00 | Montrer le jeton décodé | `iss`, `aud = collector-api`, `roles`, `exp` à 5 min : « jeton court, donc un jeton volé a une durée de vie limitée ». |
| 1:20 | Console Keycloak : realm `collector` → *Authentication → Policies* et *Realm settings → Security defenses* | Politique de mot de passe, protection brute force, événements de connexion activés, export du realm en JSON **versionné dans Git** (configuration as code). |
| 1:50 | Arrêter le stub, relancer avec `OIDC_ISSUER_URL=https://<tenant>.eu.auth0.com/`, puis `./demo.sh scenario auth0` | « Même code, même scénario, une seule variable a changé. » Mêmes 200 / 401 / 403 / 201, `iss` différent. |
| 2:30 | Console Auth0 : *Security → Multi-factor Auth*, *Attack Protection*, *Monitoring → Logs* | MFA et protections activés en 2 clics, rien à héberger ni à mettre à jour. Mais : configuration en clics (pas dans Git), rôle par défaut absent, données chez un tiers américain (région EU). |
| 3:00 | Slide de verdict | Keycloak pour Collector : souveraineté, coût prévisible, personnalisation, rôles natifs ; au prix de l'exploitation (mises à jour, haute dispo, sauvegarde), que notre cluster et notre pipeline prennent en charge. |
| 3:30 | Fin, transition vers la politique de sécurité | |

## Plan B

| Incident | Réaction (≤ 20 s) |
|---|---|
| Keycloak ne démarre pas / port pris | `docker compose down && docker compose up -d` ; en attendant, montrer la sortie enregistrée (`captures/scenario-keycloak.txt`) et la console sur la vidéo. |
| Pas de réseau → Auth0 injoignable | Dire « c'est précisément la dépendance à un SaaS » (argument de la comparaison) et passer la vidéo de secours de la partie Auth0. |
| Service de P2 en panne | Lancer le stub `annonces-stub/server.mjs` (même contrat C1). |
| Jeton expiré pendant le discours (5 min) | Relancer `./demo.sh` : il redemande un jeton à chaque exécution. |
| Tout casse | Vidéo de secours complète (clé USB + local) et captures dans le support. |

Les captures et la vidéo de secours sont enregistrées le J5 après la répétition n° 1.
