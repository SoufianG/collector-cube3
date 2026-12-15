# Auth0 — configuration du tenant de démo

Propriétaire : **P4**. Contrat : `docs/INTERFACES.md` § C2 (même nommage que Keycloak).
Durée : environ 20 min, uniquement dans la console web (pas d'export « as code » sur l'offre gratuite sans outil supplémentaire, voir la comparaison).

> Aucun secret ni mot de passe dans Git : tout va dans `auth0/.env` (copie de `.env.example`).

## 1. Créer le tenant

1. Créer un compte sur auth0.com (offre **Free**, pas de carte bancaire).
2. Créer un tenant, **région EU** (données hébergées dans l'UE, argument RGPD), environnement *Development*. Attention : à l'inscription, Auth0 crée le tenant **aux États-Unis par défaut** ; il faut cocher **« I need advanced settings »** pour choisir la région, qui ne se change plus ensuite.
3. Noter le domaine (`xxx.eu.auth0.com`) → `AUTH0_DOMAIN`.

## 2. Déclarer l'API (ressource protégée)

*Applications → APIs → Create API*
- Name : `collector-api` · Identifier (= audience) : `collector-api` · Signing algorithm : **RS256**
- Onglet *Settings* → **Enable RBAC** : activé ; **Add Permissions in the Access Token** : activé.
- Onglet *Permissions* (optionnel) : `create:annonces`, `delete:annonces`.

## 3. Déclarer l'application cliente

*Applications → Applications → Create Application*
- Name : `collector-web` · Type : **Native** (client public, PKCE, sans secret)
- Onglet **URLs** (et non *Settings*) → *Allowed Callback URLs* : `http://localhost:3000/callback`
- Onglet *Settings*, tout en bas → *Advanced Settings* → onglet *Grant Types* : cocher **Password** (uniquement pour la démo en terminal, comme `directAccessGrantsEnabled` côté Keycloak). Auth0 affiche un avertissement : « Password … with public applications is not recommended » — c'est voulu pour la démo, à désactiver en production.
- Noter le *Client ID* (sous le nom de l'application) → `AUTH0_CLIENT_ID`.
- Onglet **API Access** → ligne `collector-api` → *Edit* → *User-Delegated Access* → **Grant Access**. Sans cela : `Client … is not authorized to access resource server "collector-api"`.
- Recommandé : *Applications → APIs → collector-api → Settings* → *Maximum Access Token Lifetime* à 300 s (24 h par défaut), pour faire comme Keycloak.
- Menu *Settings* du tenant (en bas du menu de gauche) → onglet *General* → *API Authorization Settings* → *Default Directory* : choisir `Username-Password-Authentication` (obligatoire pour le flux Password).

> Il n'y a pas de bouton d'enregistrement fixe : après une modification, une barre **« You have unsaved changes » → Save** apparaît en bas de la page.
> La création de l'API ajoute automatiquement une application « collector-api (Test Application) » de type machine-to-machine : la laisser.
> Un nouveau compte a 22 jours d'essai des fonctions payantes ; la démo doit fonctionner avec l'offre gratuite seule.

## 4. Rôles et utilisateurs

*User Management → Roles* : créer `acheteur`, `vendeur`, `admin`.

*User Management → Users* (connexion `Username-Password-Authentication`) :

| E-mail | Rôles |
|---|---|
| `alice@collector.local` | acheteur |
| `bob@collector.local` | acheteur, vendeur |
| `admin@collector.local` | admin |

Mots de passe → `auth0/.env`. Cocher *Email verified* pour chacun.

> **Différence avec Keycloak :** Auth0 n'a pas de « rôle par défaut » à l'inscription. Donner `acheteur` à chaque nouvel inscrit demande une Action qui appelle la Management API (donc un client machine-to-machine et son secret). Keycloak le fait nativement avec `default-roles-collector`.

## 5. Mettre les rôles dans le jeton

*Actions → Library → Build Custom* : déclencheur **Login / Post Login**, coller `action-roles.js`, *Deploy*.
*Actions → Triggers → post-login* : glisser l'Action dans le flux, *Apply*.

Le jeton contient alors `"https://collector.shop/roles": ["acheteur","vendeur"]`, exactement comme Keycloak.

## 6. Sécurité du tenant (à montrer pendant la démo)

- *Security → Attack Protection* : Brute-force Protection, Suspicious IP Throttling, Breached Password Detection (selon l'offre).
- *Security → Multi-factor Auth* : activer *One-time Password* → à la connexion suivante, enrôlement TOTP.
- *Authentication → Database → Password Policy* : niveau **Good** au minimum.
- *Monitoring → Logs* : journaux de connexion (rétention courte sur l'offre gratuite).

## 7. Vérifier

```bash
cd demos/securite
./demo.sh token auth0 bob            # jeton + claims : iss = https://<domaine>/, aud contient collector-api
OIDC_ISSUER_URL=https://$AUTH0_DOMAIN/ node annonces-stub/server.mjs &
./demo.sh scenario auth0             # 200 / 401 / 403 / 201
```

Attention : l'émetteur Auth0 se termine par `/` (`https://xxx.eu.auth0.com/`), celui de Keycloak non. `OIDC_ISSUER_URL` doit reprendre la valeur exacte du claim `iss`.
