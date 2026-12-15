# P4 — Sécurité : 2 serveurs d'autorisation et politique de sécurité

**Responsable :** Aurore Bertrand · **Points visés :** 5/20 (démo comparative de 2 solutions techniques 3 · politique de sécurité 2)

## Livrables

| # | Livrable | Fichier |
|---|---|---|
| 1 | **Keycloak** : realm `collector`, clients, rôles et utilisateurs de démo (contrat C2), export du realm sans secrets, `docker-compose` local + manifeste pour le cluster | `demos/securite/keycloak/` |
| 2 | **Auth0** : tenant gratuit, API `collector-api`, mêmes rôles, procédure de configuration | `demos/securite/auth0/README.md` |
| 3 | **Comparaison** forces / faiblesses / limites / verdict pour Collector (auto-hébergé vs SaaS, coût, RGPD et localisation des données, MFA, fédération et connexion sociale, personnalisation, exploitation et mises à jour, montée en charge, dépendance au fournisseur) | `docs/livrables/P4-comparaison-auth.md` |
| 4 | **Politique de sécurité** intégrée au DevSecOps, couvrant obligatoirement : inventaire du parc applicatif (y compris l'existant : O365, WordPress, Adobe…) ; scans de sécurité (SAST, SCA, image, DAST, secrets) ; supervision des applications et de l'infrastructure ; analyse des risques (ex. EBIOS RM ou matrice probabilité × impact) et gestion des incidents ; **amélioration continue** (PDCA). Plus : RGPD, PCI-DSS (paiement délégué), moindre privilège, gestion des secrets, sauvegardes | `docs/livrables/P4-politique-securite.md` + un schéma |
| 5 | Contrôles de sécurité par étape du pipeline, transmis à P1 et P2 | section dans `P4-politique-securite.md` |
| 6 | **Script de démo** minuté (environ 4 min) + plan B | `demos/securite/README.md` |
| 7 | Slides | `presentation/slides/P4.md` |

## Idée de démo (à adapter)

1. Appel `POST /api/annonces` sans jeton → `401`.
2. Connexion de `alice` (acheteur) via Keycloak → jeton → `403` (pas le rôle vendeur).
3. Connexion de `bob` (vendeur) → `201`. Décoder le JWT (claims, rôles, expiration).
4. On change seulement `OIDC_ISSUER_URL` vers Auth0 → même scénario. Comparer l'administration des deux consoles, le MFA, et ce qu'il faut exploiter soi-même avec Keycloak.

## Points d'attention (grille)

- La démo doit **illustrer** les avantages et inconvénients, pas seulement montrer que les deux marchent.
- La politique doit protéger le **SI entier** (l'application et les applications existantes ou futures), pas uniquement Collector.shop.
- L'**amélioration continue** doit être explicite (boucle, revues, indicateurs de sécurité).
- Aucun client secret ni mot de passe dans Git.

## Dépendances

- **Reçoit :** les attributs qualité (cadrage), le cluster de P3 (C3), le service de P2 (C1).
- **Fournit :** l'émetteur OIDC et les rôles (C2) à P2 ; les contrôles par étape à P1 et P2.
- **Démarrage sans attendre :** Keycloak en `docker compose` local, testé avec `curl` sur un jeton ; la politique de sécurité est un document indépendant.

## Checklist

- [ ] D-003 actée
- [ ] Keycloak local + realm exporté
- [ ] Auth0 configuré
- [ ] Service Annonces testé avec les deux émetteurs
- [ ] Comparaison rédigée
- [ ] Politique de sécurité + schéma
- [ ] Script de démo + vidéo de secours
- [ ] Slides livrées à P1 (J5 midi)

## Pour ton oral individuel

Couvre l'authentification et l'autorisation du PoC, la base du plan de remédiation, et l'analyse des risques.
