# P2 — Types de tests et place dans le pipeline

> Critère de la grille : « Types de tests correctement positionnés dans le pipeline, liés aux exigences qualité » (2 points).
> Schéma : `schemas/export/P2-pipeline-tests.png` (artefact : voir `schemas/README.md`).
> Attributs qualité : D-006 (ISO 25010) : Sécurité · Fiabilité/Disponibilité · Maintenabilité/Évolutivité · Performance · Utilisabilité.

## 1. Le principe : « shift left » et « fail fast »

- **Shift left** : un défaut coûte d'autant moins cher qu'on le trouve tôt. On place donc les contrôles le plus à gauche possible, dès la pull request, plutôt qu'en recette ou en production.
- **Fail fast** : les étapes vont de la plus rapide et la moins coûteuse (lint, quelques secondes) à la plus lente (déploiement, plusieurs minutes). Le premier échec arrête le pipeline : on ne construit pas une image dont le code ne passe pas les tests, et on **ne publie jamais une image qui n'a pas été scannée et testée**.
- **Pyramide des tests** : beaucoup de tests unitaires (rapides, précis), moins de tests d'intégration, peu de tests de bout en bout (lents, fragiles). Notre service : 48 tests unitaires et de routes, 10 tests d'intégration, 1 test de fumée après déploiement.
- **Porte de qualité (quality gate)** : chaque étape a un critère de blocage explicite (colonne « Bloquant si »). Une étape non bloquante n'est qu'un rapport : on l'assume pour les sévérités basses afin de ne pas noyer l'équipe.

## 2. Les tests de notre pipeline (démontrés)

Les 7 étapes du contrat C4, identiques dans GitHub Actions et GitLab CI. Toutes tournent à chaque push et à chaque pull request / merge request.

| # | Étape | Type de test | Ce qui est vérifié sur Collector | Bloquant si | Attribut qualité (D-006) | Exigence du contexte |
|---|---|---|---|---|---|---|
| 1 | `lint` | Analyse statique de qualité | Erreurs probables, `eqeqeq`, `no-eval`, variables inutilisées | une erreur ESLint | Maintenabilité | Évolutivité : une équipe qui grandit doit relire un code homogène |
| 2 | `test-unit` | Tests unitaires + couverture | Contrôle automatique des annonces (e-mails et téléphones refusés), extraction des rôles Keycloak/Auth0, validation des entrées (prix > 0, champs obligatoires), autorisation par rôle sur chaque route | un test échoue, couverture < 80 % des lignes ou < 70 % des branches | Fiabilité, Maintenabilité | F8, F11, F2, F16 |
| 3 | `sast` | SAST (analyse statique de sécurité) | Injections, `eval`, secrets en dur, mauvaises pratiques Node.js (règles Semgrep) | une alerte Semgrep | Sécurité | Sécurité de premier plan (transactions financières) |
| 3 | `dependency-scan` | SCA (analyse de composition logicielle) | CVE connues dans les bibliothèques de production (`npm audit`) | une CVE haute ou critique | Sécurité | idem, et inventaire des composants (politique P4) |
| 4 | `build` | (construction, pas un test) | Image reproductible, distroless, non root, étiquetée par le SHA du commit | échec du build | Fiabilité (traçabilité) | — |
| 5 | `scan-image` | Scan de vulnérabilités de l'image | Paquets de l'OS et du runtime embarqués (Trivy) | une CVE **critique** qui a un correctif | Sécurité | idem |
| 6 | `test-integration` | Tests d'intégration (boîte noire) | L'**image réelle** démarrée, avec un vrai échange OIDC (découverte, JWKS, signature RS256) : 401 sans jeton ou jeton expiré, 403 pour un acheteur, 201 pour un vendeur (jetons « Keycloak » et « Auth0 »), 422 si l'annonce contient un e-mail, 204 puis 404 pour l'admin | une réponse ne respecte pas le contrat C1 | Fiabilité, Sécurité | F2, F5, F8, F11, F16 |
| 7 | `deploy-dev` | Test de fumée (smoke test) après déploiement | Rollout Kubernetes réussi, sondes readiness/liveness, `GET /health` et `GET /api/annonces` à travers le Service | rollout en échec ou `/health` KO | Fiabilité/Disponibilité | Évolutivité : déploiements fréquents et sûrs |

**Pourquoi cet ordre ?**
- Le lint et les tests unitaires d'abord : ils ne demandent que Node.js, prennent quelques secondes et attrapent la majorité des erreurs.
- La sécurité du **code** (`sast`) avant le build : inutile de construire une image à partir d'un code vulnérable.
- La sécurité de l'**image** (`scan-image`) juste après le build : l'image contient plus que notre code (OS, runtime Node.js), il faut la scanner elle-même.
- L'intégration après le scan : on ne fait tourner que des images saines, et on teste le livrable exact qui sera déployé (même SHA).
- Le déploiement en dernier, et la publication de l'image dans le registre seulement sur `main`, une fois tout le reste vert.

**Les tests de sécurité (étapes 3, 5 et 7)** sont ceux que P4 rattache à la politique de sécurité (contrat C4).

> **Note d’architecture (D-008).** Dans la cible, la règle « pas de coordonnées personnelles » appartient au composant **Contrôle des annonces** (Service Confiance), déclenché par l’événement `AnnonceSoumise`. Le service de démo l’embarque en synchrone : c’est le même code, testé de la même façon.

## 3. Les tests prévus pour la cible Collector (hors démo)

Ils ne tournent pas dans le pipeline de pull request, parce qu'ils sont trop lents ou ont besoin d'un environnement complet. Ils font partie de la stratégie de test de Collector.

| Type de test | Où et quand | Ce qui est vérifié | Attribut qualité | Exigence |
|---|---|---|---|---|
| **End-to-end** | Staging, avant chaque mise en production | Parcours complet dans un navigateur : inscription, publication, achat, paiement simulé, notation | Fiabilité, Utilisabilité | F1, F3, F5 |
| **Charge et performance** | Staging, chaque nuit et avant les événements (ventes en direct) | Temps de réponse au 95e centile, débit, comportement lors de la montée en charge (HPA) | Performance | Évolutivité, ventes événementielles |
| **DAST** (test dynamique de sécurité) | Environnement dev déployé, après `deploy-dev` | Attaques sur l'application en marche : OWASP Top 10, en-têtes, authentification | Sécurité | Transactions financières |
| **Accessibilité** | Pipeline du front, à chaque PR | Règles WCAG 2.1 AA / RGAA (contrastes, libellés, navigation clavier) | Utilisabilité | F14 |
| **Détection de secrets** | Pipeline, étape `sast` | Clés et mots de passe commités par erreur | Sécurité | Politique de secrets (P4) |
| **Tests de contrat entre services** | Pipeline de chaque service | Un service qui change son API ne casse pas ses consommateurs (ex. Annonces → Notifications) | Maintenabilité | Architecture en services (D-005) |
| **Supervision et tests synthétiques** | Production, en continu | Disponibilité, taux d'erreurs, alertes sur objectifs de service (SLO) | Fiabilité/Disponibilité | Observabilité |

## 4. Ce qu'on dit à l'oral (fil conducteur, ≈ 1 min)

1. « Un test n'a de valeur que s'il protège un attribut qualité. Sur Collector, l'attribut n° 1 est la sécurité, c'est pourquoi la moitié de notre pipeline est faite de contrôles de sécurité. »
2. « On va du moins cher au plus cher : lint, unitaires, sécurité du code, build, sécurité de l'image, intégration, déploiement. Au premier échec, on s'arrête : aucune image non scannée n'est publiée. »
3. « Exemple concret : la règle métier F8 interdit les échanges d'e-mails ou de téléphones. Elle est testée en unitaire sur une quinzaine de cas, puis en intégration sur l'image réelle, qui renvoie 422. »
4. « Ce qui est trop lent pour une PR (end-to-end, charge, DAST) tourne sur staging, chaque nuit ou avant release. La supervision prend le relais en production. »

## 5. Questions probables du jury

- **Différence entre SAST, SCA, DAST et scan d'image ?** SAST : lit notre code source sans l'exécuter. SCA : vérifie les bibliothèques tierces contre les bases de CVE. Scan d'image : idem pour tout ce que contient l'image (OS, runtime). DAST : attaque l'application en marche, sans voir le code.
- **Test unitaire ou test d'intégration ?** Unitaire : une fonction ou une route en mémoire, dépendances remplacées (ici, le serveur d'autorisation est simulé par une fonction). Intégration : plusieurs composants réels ensemble (ici, l'image Docker + un vrai échange OIDC sur le réseau).
- **Pourquoi bloquer seulement sur les CVE critiques de l'image ?** Les CVE de l'OS sans correctif disponible ne peuvent pas être corrigées par nous : bloquer dessus paralyserait l'équipe. Les CVE hautes sont remontées dans le rapport (onglet Security de GitHub, artefact GitLab) et traitées dans le plan de remédiation. On durcira le seuil quand la dette sera résorbée (amélioration continue).
- **80 % de couverture, pourquoi ?** C'est un garde-fou, pas un objectif : il empêche la couverture de baisser. Nous sommes à environ 98 % des lignes. La couverture ne prouve pas la qualité des assertions : c'est pour cela qu'on cible les cas métier (F8, rôles).
- **Pourquoi un faux serveur OIDC dans les tests ?** Pour tester la vraie vérification des jetons (signature, expiration, audience) sans dépendre de Keycloak ou d'Auth0 : le test est rapide, reproductible et ne contient aucun secret. Les deux vrais fournisseurs sont testés dans la démo de P4.
