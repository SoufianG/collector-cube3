# P2 — Types de tests et place dans le pipeline

> Critère de la grille : « Types de tests correctement positionnés dans le pipeline, liés aux exigences qualité » (2 points).
> Schéma : `schemas/export/P2-pipeline-tests.png` (artefact : voir `schemas/README.md`).
> Attributs qualité : D-006 (ISO 25010) : Sécurité · Fiabilité/Disponibilité · Maintenabilité/Évolutivité · Performance · Utilisabilité.

## 1. Le principe : « shift left » et « fail fast »

- **Shift left** : un défaut coûte d'autant moins cher qu'on le trouve tôt. On place donc les contrôles le plus à gauche possible, dès la pull request, plutôt qu'en recette ou en production.
- **Fail fast** : les étapes vont de la plus rapide et la moins coûteuse (lint, quelques secondes) à la plus lente (déploiement, plusieurs minutes). Le premier échec arrête le pipeline : on ne construit pas une image dont le code ne passe pas les tests, et on **ne publie jamais une image qui n'a pas été scannée et testée**.
- **Pyramide des tests** : beaucoup de tests unitaires (rapides, précis), moins de tests d'intégration, peu de tests de bout en bout (lents, fragiles). Notre service : 55 tests unitaires et de routes, 16 tests d'intégration (7 avec un vrai Keycloak, 9 avec des jetons piégés), un scan DAST passif et un test de fumée après déploiement.
- **Porte de qualité (quality gate)** : chaque étape a un critère de blocage explicite (colonne « Bloquant si »). Une étape non bloquante n'est qu'un rapport : on l'assume pour les sévérités basses afin de ne pas noyer l'équipe.

## 2. Les tests de notre pipeline (démontrés)

Les 7 étapes du contrat C4, identiques dans GitHub Actions et GitLab CI. Toutes tournent à chaque push et à chaque pull request / merge request.
Les contrôles de sécurité et leurs seuils appliquent la politique de P4 (`docs/livrables/P4-politique-securite.md` § 5).

| # | Étape (jobs) | Type de test | Ce qui est vérifié sur Collector | Bloquant si | Attribut qualité (D-006) | Exigence du contexte |
|---|---|---|---|---|---|---|
| 1 | `lint` | Analyse statique de qualité | Erreurs probables, `eqeqeq`, `no-eval`, variables inutilisées | une erreur ESLint | Maintenabilité | Évolutivité : une équipe qui grandit doit relire un code homogène |
| 2 | `test-unit` | Tests unitaires + couverture | Contrôle automatique des annonces (e-mails et téléphones refusés) ; **règles d'autorisation 401 / 403 / 201** sur chaque route ; vérification des jetons : `alg=none`, HS256 avec la clé publique, jeton falsifié, expiré, autre émetteur ou audience, rotation de clé ; validation des entrées | un test échoue, couverture < 80 % des lignes ou < 70 % des branches | Fiabilité, Maintenabilité, Sécurité | F2, F8, F11, F16 |
| 3 | `sast` | SAST (analyse statique de sécurité) | Injections, `eval`, mauvaises pratiques Node.js (Semgrep) | une alerte Semgrep | Sécurité | Sécurité de premier plan (transactions financières) |
| 3 | `dependency-scan` | SCA (analyse de composition logicielle) | CVE connues dans les bibliothèques de production (`npm audit`) | une CVE haute ou critique | Sécurité | idem, et inventaire des composants (politique P4) |
| 3 | `secret-scan` | Détection de secrets | Mots de passe, clés, jetons dans **tout l'historique Git** (Gitleaks) | un secret trouvé | Sécurité | Aucun secret dans Git (`CLAUDE.md`) |
| 4 | `build`, `sbom` | (construction, pas un test) + **SBOM** | Image reproductible, distroless, non root, étiquetée par le SHA ; inventaire CycloneDX de tous ses composants | échec du build | Fiabilité (traçabilité), Sécurité (inventaire) | Inventaire du parc applicatif (politique P4) |
| 5 | `scan-image` | Scan de vulnérabilités de l'image, puis **signature** | Paquets de l'OS et du runtime embarqués (Trivy) ; l'image scannée est signée (cosign, Sigstore, sans clé à stocker) | une CVE **critique ou haute** qui a un correctif | Sécurité | idem |
| 6 | `test-integration` | Tests d'intégration (boîte noire) + **DAST** de base | L'**image réelle** avec un **vrai Keycloak** (realm de P4) : scénario C2 200 / 401 / 403 / 201, 422 sur un e-mail, suppression par l'admin ; les mêmes jetons piégés qu'en unitaire, cette fois contre le conteneur ; **scan passif OWASP ZAP** du service en marche | une réponse ne respecte pas C1/C2, ou une alerte ZAP **haute** | Fiabilité, Sécurité | F2, F5, F8, F11, F16 |
| 7 | `deploy-dev` | Contrôle de conformité + test de fumée | **Signature de l'image vérifiée** (seule l'image signée par le pipeline est admise) ; manifestes conformes (schéma kubeconform, règles Trivy : non-root, ressources limitées, pas de privilèges) ; rollout Kubernetes, sondes, `GET /health` | signature invalide, manifeste non conforme, rollout en échec | Fiabilité/Disponibilité, Sécurité | Évolutivité : déploiements fréquents et sûrs |
| 7 | `publish-image` (sur `main`) | — | Publication dans le registre, signature de l'image publiée et vérification | push ou signature en échec | Sécurité (chaîne d'approvisionnement) | — |

**Pourquoi cet ordre ?**
- Le lint et les tests unitaires d'abord : ils ne demandent que Node.js, prennent quelques secondes et attrapent la majorité des erreurs.
- La sécurité du **code**, des **dépendances** et de l'**historique** (`sast`) avant le build : inutile de construire une image à partir d'un code vulnérable ou d'un dépôt qui contient un secret.
- La sécurité de l'**image** (`scan-image`) juste après le build : l'image contient plus que notre code (OS, runtime Node.js). On ne signe que ce qui a passé le scan : la signature atteste « scannée par notre pipeline ».
- L'intégration après le scan : on ne fait tourner que des images saines, et on teste le livrable exact qui sera déployé (même SHA).
- Le DAST juste après les tests d'intégration : il a besoin du service en marche, qui est déjà démarré.
- Le déploiement en dernier, après vérification de la signature ; la publication dans le registre seulement sur `main`.

**Les tests de sécurité** (étapes 2, 3, 5, 6 et 7) sont ceux que P4 rattache à la politique de sécurité (contrat C4).

> **Note d’architecture (D-008).** Dans la cible, la règle « pas de coordonnées personnelles » appartient au composant **Contrôle des annonces** (Service Confiance), déclenché par l’événement `AnnonceSoumise`. Le service de démo l’embarque en synchrone : c’est le même code, testé de la même façon.

## 3. Les tests prévus pour la cible Collector (hors démo)

Ils ne tournent pas dans le pipeline de pull request, parce qu'ils sont trop lents ou ont besoin d'un environnement complet. Ils font partie de la stratégie de test de Collector.

| Type de test | Où et quand | Ce qui est vérifié | Attribut qualité | Exigence |
|---|---|---|---|---|
| **End-to-end** | Staging, avant chaque mise en production | Parcours complet dans un navigateur : inscription, publication, achat, paiement simulé, notation | Fiabilité, Utilisabilité | F1, F3, F5 |
| **Charge et performance** | Staging, chaque nuit et avant les événements (ventes en direct) | Temps de réponse au 95e centile, débit, comportement lors de la montée en charge (HPA) | Performance | Évolutivité, ventes événementielles |
| **DAST complet** (scan actif) | Staging, chaque semaine | Attaques actives sur l'application complète (injections, authentification) ; le pipeline ne fait que le scan passif | Sécurité | Transactions financières |
| **Accessibilité** | Pipeline du front, à chaque PR | Règles WCAG 2.1 AA / RGAA (contrastes, libellés, navigation clavier) | Utilisabilité | F14 |
| **Tests de contrat entre services** | Pipeline de chaque service | Un service qui change son API ne casse pas ses consommateurs (ex. Annonces → Notifications) | Maintenabilité | Architecture en services (D-005) |
| **Scan des images en production** | Chaque jour | Nouvelles CVE publiées après le déploiement | Sécurité | Politique P4 § 5 |
| **Supervision et tests synthétiques** | Production, en continu | Disponibilité, taux d'erreurs, alertes sur objectifs de service (SLO) | Fiabilité/Disponibilité | Observabilité |

## 4. Ce qu'on dit à l'oral (fil conducteur, ≈ 1 min)

1. « Un test n'a de valeur que s'il protège un attribut qualité. Sur Collector, l'attribut n° 1 est la sécurité, c'est pourquoi la moitié de notre pipeline est faite de contrôles de sécurité. »
2. « On va du moins cher au plus cher : lint, unitaires, sécurité du code, build, sécurité de l'image, intégration, déploiement. Au premier échec, on s'arrête : aucune image non scannée n'est publiée. »
3. « Exemple concret : la règle métier F8 interdit les échanges d'e-mails ou de téléphones. Elle est testée en unitaire sur une quinzaine de cas, puis en intégration sur l'image réelle avec un vrai Keycloak, qui renvoie 422. »
4. « Côté authentification, on ne se contente pas de vérifier que ça marche : on vérifie que ça **refuse**. Jeton non signé, signé avec la clé publique, expiré, pour une autre API : tout est rejeté, en unitaire puis contre l'image réelle. Et on rejoue le scénario de P4 avec un vrai Keycloak. »
5. « Ce qui est trop lent pour une PR (end-to-end, charge, DAST actif) tourne sur staging, chaque nuit ou chaque semaine. La supervision prend le relais en production. »

## 5. Questions probables du jury

- **Différence entre SAST, SCA, DAST et scan d'image ?** SAST : lit notre code source sans l'exécuter. SCA : vérifie les bibliothèques tierces contre les bases de CVE. Scan d'image : idem pour tout ce que contient l'image (OS, runtime). DAST : attaque l'application en marche, sans voir le code.
- **Test unitaire ou test d'intégration ?** Unitaire : une fonction ou une route en mémoire, dépendances remplacées (ici, le serveur d'autorisation est simulé par une fonction). Intégration : plusieurs composants réels ensemble (ici, l'image Docker + un vrai échange OIDC sur le réseau).
- **Pourquoi bloquer seulement sur les CVE critiques de l'image ?** Les CVE de l'OS sans correctif disponible ne peuvent pas être corrigées par nous : bloquer dessus paralyserait l'équipe. Les CVE hautes sont remontées dans le rapport (onglet Security de GitHub, artefact GitLab) et traitées dans le plan de remédiation. On durcira le seuil quand la dette sera résorbée (amélioration continue).
- **80 % de couverture, pourquoi ?** C'est un garde-fou, pas un objectif : il empêche la couverture de baisser. Nous sommes à environ 98 % des lignes. La couverture ne prouve pas la qualité des assertions : c'est pour cela qu'on cible les cas métier (F8, rôles).
- **Pourquoi un faux serveur OIDC en plus de Keycloak ?** Keycloak ne délivre que des jetons valides. Pour prouver que le service **refuse** les attaques connues (`alg=none`, confusion de clé HS256, signature falsifiée), il faut fabriquer ces jetons : c'est le rôle du faux serveur, utilisé uniquement en test. Le vrai Keycloak, lui, prouve que le scénario nominal de P4 fonctionne.
- **Pourquoi signer l'image ?** Pour garantir que l'image déployée est bien celle que le pipeline a construite et scannée, et pas une image poussée à la main dans le registre. La signature est « keyless » : cosign utilise le jeton OIDC du job (GitHub ou GitLab), il n'y a aucune clé privée à protéger, et chaque signature est inscrite dans le journal public Rekor.
- **Mots de passe des utilisateurs de test ?** Générés au hasard à chaque exécution par `run.sh` : aucun secret stocké, ni dans Git ni dans les variables du pipeline.
