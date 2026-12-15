# P4 — Comparaison des serveurs d'autorisation : Keycloak vs Auth0

> Livrable P4 n° 3 · Décision D-003 · Démo : `demos/securite/README.md`
> Grille : « 2 solutions techniques expérimentées, démo mettant en avant avantages et inconvénients » (3 pts).

## 1. Pourquoi un serveur d'autorisation pour Collector ?

Collector gère des **transactions financières** entre particuliers : la sécurité est l'exigence n° 1 du contexte. L'identité est au cœur de plusieurs exigences :

- **F2** : trois profils (acheteur, vendeur, admin), un acheteur pouvant aussi être vendeur → des **rôles cumulables** ;
- **F5** : inscription obligatoire pour acheter ou vendre, catalogue public → certaines routes protégées, d'autres non ;
- **F16** : actions réservées à l'admin (catégories, suppression d'articles ou de vendeurs) ;
- **F14** : internationalisation et accessibilité, y compris sur les écrans de connexion.

Plutôt que de coder l'authentification dans chaque service (stockage de mots de passe, MFA, réinitialisation…), on la **délègue** à un composant spécialisé, le **Serveur d'autorisation** (`docs/CONVENTIONS.md`), qui parle **OpenID Connect / OAuth 2.0**. Les services ne reçoivent qu'un **jeton JWT signé** (RS256) et vérifient :

1. la **signature** (clé publique publiée par l'émetteur, JWKS) → le jeton n'a pas été modifié ;
2. l'**émetteur** `iss` → il vient bien de notre serveur d'autorisation ;
3. l'**audience** `aud = collector-api` → il a été émis pour notre API, pas pour une autre application ;
4. l'**expiration** `exp` (5 min) → un jeton volé est vite inutilisable ;
5. puis le **rôle** (claim `https://collector.shop/roles`) → autorisation.

On distingue ainsi **authentification** (qui es-tu ? → 401 si absent ou invalide) et **autorisation** (as-tu le droit ? → 403). C'est exactement ce que montre la démo.

## 2. Les deux solutions

| | **Keycloak** | **Auth0** |
|---|---|---|
| Nature | Logiciel **open source** (licence Apache 2.0), projet de la CNCF, porté par Red Hat | **SaaS** (Identity as a Service), propriété d'Okta |
| Hébergement | **Chez nous** : conteneur sur notre cluster Kubernetes | Chez l'éditeur (AWS) ; tenant en **région EU** |
| Modèle de coût | Licence gratuite ; on paie l'infrastructure et le temps d'exploitation (support Red Hat en option) | Gratuit jusqu'à 25 000 utilisateurs actifs par mois (MAU) au 15/12/2026 ; au-delà ou pour les fonctions avancées, offres payantes facturées au nombre de MAU |
| Ce qu'on a monté | Realm `collector`, clients `collector-web` (public, PKCE) et `collector-api` (audience), rôles, 3 utilisateurs, politiques : tout dans **un fichier JSON versionné** | Tenant EU, API `collector-api` (RBAC), application `collector-web`, 3 rôles, 3 utilisateurs, une Action pour mettre les rôles dans le jeton : **en clics dans la console** |

Les deux émettent des jetons équivalents. Le **même code** (Service Annonces) accepte l'un ou l'autre : seule `OIDC_ISSUER_URL` change (contrat C2).

## 3. Comparaison critère par critère

| Critère | Keycloak | Auth0 | Avantage pour Collector |
|---|---|---|---|
| **Mise en route** | `docker compose up` + import du realm : 2 min une fois le fichier écrit ; la première configuration demande de comprendre realms, clients et mappers | Compte créé en 5 min, assistants guidés, documentation et SDK très soignés | Auth0 |
| **Exploitation** | À notre charge : mises à jour (plusieurs versions majeures par an), base PostgreSQL, haute disponibilité (2 réplicas + cache distribué), sauvegardes, supervision, TLS | Rien à exploiter : disponibilité, correctifs et montée en charge assurés par l'éditeur (engagement de disponibilité selon l'offre) | Auth0 |
| **Configuration as code** | Realm exporté en JSON, **versionné dans Git**, relu en PR, réimporté à l'identique (démo et cluster) | Configuration en clics ; l'« as code » demande un outil en plus (Deploy CLI ou fournisseur Terraform) | Keycloak |
| **Coût** | Prévisible et indépendant du nombre d'utilisateurs : quelques centaines de Mo de RAM par réplica + une base + du temps d'équipe | Gratuit pour démarrer ; ensuite coût **proportionnel aux utilisateurs actifs**, qui augmente avec le succès d'une marketplace grand public. MFA avancé, domaine personnalisé et rétention des journaux plus longue selon l'offre | Auth0 au départ, Keycloak à l'échelle |
| **RGPD et localisation des données** | Données sur **notre** infrastructure, chez l'hébergeur que nous choisissons (possible en France, hors Cloud Act) | Région EU (AWS Allemagne / Irlande), contrat de sous-traitance (DPA) disponible ; mais éditeur américain soumis au **Cloud Act**, et sous-traitant supplémentaire à inscrire au registre | Keycloak |
| **MFA** | TOTP, WebAuthn / passkeys, flux d'authentification configurables (ex. MFA **obligatoire pour les rôles vendeur et admin**) | OTP, push, WebAuthn activables en 2 clics ; fonctions avancées (MFA adaptatif selon le risque) sur les offres payantes | Égalité (Auth0 plus rapide, Keycloak plus fin) |
| **Protection des comptes** | Brute force (verrouillage progressif), politique de mot de passe riche, historique | Brute force, limitation par IP suspecte, détection de mots de passe compromis (selon l'offre) | Auth0 (détection de fuites intégrée) |
| **Fédération et connexion sociale** | Courtage d'identité : Google, Apple, Facebook… ; fédération LDAP / Active Directory ; SAML | Connexions sociales nombreuses et prêtes à l'emploi ; connexions entreprise limitées sur l'offre gratuite | Égalité |
| **Rôles et autorisation** | Rôles de realm, **rôles par défaut à l'inscription** (`acheteur`), rôles composites, groupes, autorisations fines | RBAC par API ; **pas de rôle par défaut** : il faut une Action qui appelle la Management API (donc un secret de plus) | Keycloak |
| **Personnalisation (F14)** | Thèmes complets (HTML/CSS) pour les écrans de connexion, e-mails et compte ; i18n fr/en ; extensions Java (SPI) | Universal Login personnalisable (logo, couleurs, textes, i18n) ; personnalisation poussée limitée et domaine personnalisé conditionné à une carte bancaire | Keycloak |
| **Montée en charge** | Horizontale (réplicas + cache distribué) : c'est à nous de dimensionner et de tester (test de charge) | Élastique et transparente ; limites de débit des API selon l'offre | Auth0 |
| **Dépendance au fournisseur** | Standard ouvert, code source disponible, données dans notre base : réversible | Standard OIDC (le code applicatif reste portable) mais les **comptes utilisateurs** sont chez Auth0 ; l'export des hachages de mots de passe passe par le support | Keycloak |
| **Surface d'attaque et responsabilité** | Nous sommes responsables des correctifs : une CVE non corrigée est **notre** faille | Responsabilité partagée : l'éditeur corrige vite, mais un incident chez lui nous touche (ex. compromission du support Okta en 2023) | Selon la maturité de l'équipe |

## 4. Forces, faiblesses, limites

### Keycloak
- **Forces** : maîtrise totale et souveraineté des données ; configuration versionnée dans Git (cohérent avec notre démarche DevSecOps) ; coût indépendant du nombre d'utilisateurs ; rôles par défaut et autorisations fines ; personnalisation complète des écrans (i18n, accessibilité).
- **Faiblesses** : exploitation à notre charge (mises à jour, haute disponibilité, sauvegardes) ; courbe d'apprentissage (realms, mappers, flux) ; console d'administration dense.
- **Limites constatées pendant la démo** : en mode `start-dev` (HTTP, base en mémoire), rien ne survit à un redémarrage → la production exige `start`, PostgreSQL, TLS et un nom d'hôte fixe ; l'émetteur `iss` doit être **le même** pour le navigateur et pour les services du cluster (point d'attention transmis à P3).

### Auth0
- **Forces** : démarrage immédiat, zéro exploitation ; MFA et protections contre les attaques activables en quelques clics ; excellente documentation ; disponibilité garantie par l'éditeur.
- **Faiblesses** : coût croissant avec les utilisateurs actifs ; configuration en clics, difficile à relire et à reproduire ; dépendance à un éditeur américain ; pas de rôle par défaut.
- **Limites constatées** : offre gratuite → journaux conservés peu de temps, MFA avancé et support réservés aux offres payantes ; le flux `password` utilisé pour la démo en terminal doit être explicitement activé (et ne doit pas l'être en production) ; l'émetteur se termine par `/`, à recopier exactement.
- **Constaté en le configurant (15/12)** :
  - le tenant est créé **aux États-Unis par défaut** ; la région ne se change plus ensuite (il a fallu recréer le compte en cochant « advanced settings ») → risque RGPD si personne n'y pense ;
  - le jeton d'accès dure **24 h par défaut** (5 min dans notre realm Keycloak) : réduit à 300 s dans les réglages de l'API `collector-api`, vérifié sur un jeton ;
  - l'application doit être **explicitement autorisée** sur l'API (onglet *API Access*), sinon `Client is not authorized to access resource server` ;
  - un nouveau compte bénéficie de 22 jours d'essai des fonctions payantes : ce qu'on voit au début n'est pas ce que donne l'offre gratuite ;
  - la console évolue souvent (onglets déplacés) : la procédure écrite vieillit vite, contrairement à un fichier de configuration versionné.

## 5. Verdict pour Collector : **Keycloak**

1. **Sécurité et conformité** : la donnée d'identité de nos clients reste sur notre infrastructure, chez un hébergeur que nous choisissons ; pas de sous-traitant supplémentaire soumis au Cloud Act.
2. **Coût à l'échelle** : une marketplace grand public vise des dizaines de milliers d'utilisateurs ; avec Keycloak, le coût ne dépend pas du nombre d'utilisateurs actifs.
3. **Cohérence DevSecOps** : la configuration du realm est un fichier relu en PR, testé et déployé par le pipeline comme le reste.
4. **Besoins métier** : rôle `acheteur` par défaut à l'inscription (F5), cumul acheteur + vendeur (F2), écrans de connexion à nos couleurs et traduits (F14).
5. **Plateforme déjà là** : nous exploitons déjà un cluster Kubernetes (D-004) ; Keycloak n'est qu'une charge de plus, avec ses sondes de santé et ses métriques.

**Le prix à payer, et comment on le maîtrise :**

| Risque | Mesure |
|---|---|
| Correctifs de sécurité oubliés | Image surveillée par le scan d'image du pipeline (étape `scan-image`), montée de version planifiée chaque mois |
| Indisponibilité = plus personne ne peut se connecter | 2 réplicas, base PostgreSQL managée avec sauvegardes, sondes de santé, alerte sur `/health/ready` |
| Manque de compétences dans une petite équipe | Configuration as code documentée, formation d'un deuxième référent, support Red Hat envisageable |

**Quand Auth0 serait le bon choix :** si la priorité absolue était la mise sur le marché, sans personne pour exploiter un serveur d'identité. Grâce à OIDC, le code des services ne change pas : on garde la possibilité de basculer, **la migration des comptes** restant le vrai coût de sortie.

## 6. Résultat des tests (15/12)

Même Service Annonces (stub), même script `demo.sh`, seule `OIDC_ISSUER_URL` change :

| Cas | Keycloak | Auth0 |
|---|---|---|
| Catalogue sans jeton | 200 | 200 |
| Publier sans jeton | 401 | 401 |
| alice (acheteur) publie | 403 | 403 |
| bob (vendeur) publie | 201 | 201 |
| alice supprime / admin supprime | 403 / 204 | 403 / 204 |
| Jeton de l'autre fournisseur présenté | refusé (401, clé inconnue) | refusé (401, clé inconnue) |

Sorties enregistrées : `demos/securite/captures/scenario-keycloak.txt` et `scenario-auth0.txt` (plan B).

## 7. Questions probables du jury

- **Pourquoi RS256 et pas HS256 ?** Asymétrique : les services n'ont que la clé publique ; un service compromis ne peut pas fabriquer de jetons. Le stub refuse tout autre algorithme (protection contre `alg=none`).
- **Et si on vole un jeton ?** Durée de vie de 5 min, HTTPS obligatoire en production, refresh token révoqué à chaque usage (`revokeRefreshToken`), déconnexion = révocation de la session côté serveur.
- **Pourquoi le flux « password » dans la démo ?** Uniquement pour obtenir un jeton en terminal. L'application web utilise **authorization code + PKCE** (client public, aucun secret dans le navigateur). En production, on désactive ce flux.
- **Où sont les mots de passe de démo ?** Dans `.env`, ignoré par Git ; le realm versionné contient des placeholders `${ALICE_PASSWORD}` résolus à l'import.
- **Comment l'API Gateway s'insère-t-elle ?** Elle peut faire une première vérification du jeton (signature, expiration, limitation de débit) ; chaque service revérifie l'audience et le rôle (défense en profondeur).
