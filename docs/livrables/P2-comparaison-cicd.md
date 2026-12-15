# P2 — Comparaison GitHub Actions vs GitLab CI

> Critère de la grille : « 2 plateformes CI/CD expérimentées, démo mettant en avant avantages et inconvénients » (3 points).
> Décision : D-002. Fichiers : `.github/workflows/ci.yml`, `.gitlab-ci.yml`, `.github/workflows/mirror-gitlab.yml`.
> Grille commune (`CONVENTIONS.md` § 4) : forces / faiblesses / limites / verdict pour Collector.

## 1. Méthode : une comparaison honnête

- **Même code** : le dépôt GitHub est poussé automatiquement vers GitLab.com par `mirror-gitlab.yml`, donc les deux outils construisent exactement le même commit.
- **Mêmes étapes, mêmes noms, même ordre** (contrat C4) : `lint` → `test-unit` → `sast` (+ `dependency-scan`) → `build` → `scan-image` → `test-integration` → `deploy-dev`.
- **Mêmes outils dans les étapes** (ESLint, `node:test`, Semgrep, npm audit, Gitleaks, Trivy, cosign, Keycloak, OWASP ZAP) et mêmes versions épinglées. L'étape `test-integration` exécute **le même script** (`app/annonces/test/integration/run.sh`) dans les deux outils. Ce qui diffère, c'est donc **la plateforme**, pas l'outillage : c'est elle qu'on compare.
- Les différences observées viennent de la pratique (montage des deux pipelines), pas seulement de la documentation.

## 2. Les deux outils en une phrase

- **GitHub Actions** : moteur de workflows intégré à GitHub. Un workflow = des **jobs** indépendants reliés par `needs`, composés de **steps** qui appellent des commandes ou des **actions** réutilisables du Marketplace. Runners hébergés = machines virtuelles complètes.
- **GitLab CI** : moteur de pipelines intégré à GitLab, plateforme DevSecOps « tout-en-un ». Un pipeline = des **stages** ordonnés contenant des **jobs**, chacun exécuté dans un **conteneur** (image Docker). Réutilisation par `include`, modèles et composants du catalogue CI/CD.

## 3. Comparaison point par point (constatée en montant les pipelines)

| Critère | GitHub Actions | GitLab CI | Avantage |
|---|---|---|---|
| **Modèle du pipeline** | Jobs + `needs` (graphe). Les « étapes » de C4 sont des jobs, leur ordre vient de `needs`. | `stages` ordonnés natifs, plus `needs` pour paralléliser. Le contrat C4 se lit directement dans le fichier. | GitLab (lisibilité du séquencement) |
| **Lisibilité du YAML** | Verbeux : `actions/checkout`, `setup-node`, `upload/download-artifact` répétés dans chaque job (≈ 260 lignes). | Plus compact grâce aux modèles `extends` (`.node`, `.docker`) et au clone automatique (≈ 200 lignes). | GitLab |
| **Environnement d'exécution** | VM Ubuntu complète avec Docker installé : `docker run`, Kind, `kubectl` fonctionnent directement. | Job dans un conteneur. Pour construire ou lancer des conteneurs, il faut **Docker-in-Docker** (service `docker:dind`, mode privilégié, TLS) : plus de configuration, réseau imbriqué (on joint les conteneurs via l'hôte `docker`, pas `localhost`). | GitHub |
| **Déploiement Kubernetes de test** | Cluster **Kind éphémère** en une action (`helm/kind-action`) : vrai rollout + test de fumée dans le runner. | Kind dans Docker-in-Docker est fragile sur les runners partagés : on se limite à valider les manifestes (`kubeconform`). Le déploiement réel passerait par l'**agent GitLab pour Kubernetes** installé dans le cluster. | GitHub (pour la démo) |
| **Passage d'artefacts entre jobs** | Explicite : `upload-artifact` puis `download-artifact` dans chaque job consommateur. | Implicite : les artefacts des jobs précédents (`needs`) sont téléchargés automatiquement. | GitLab |
| **Rapports de tests** | Pas d'affichage natif des rapports JUnit : on écrit un résumé (`$GITHUB_STEP_SUMMARY`) ou on ajoute une action tierce. | Onglet **Tests** natif (`artifacts:reports:junit`) dans le pipeline et la merge request ; **couverture** extraite par une regex et affichée dans la MR. | GitLab |
| **Rapports de sécurité** | Format **SARIF** standard envoyé dans l'onglet **Security → Code scanning** (Semgrep et Trivy). Gratuit sur un dépôt public ; payant (GitHub Code Security) sur un dépôt privé. | Rapports au format GitLab (`reports:sast`) ; les analyseurs tournent dans toutes les offres, mais la consolidation (rapport de vulnérabilités, widget de MR, politiques de sécurité) est réservée à l'offre **Ultimate**. Modèles prêts à l'emploi (`Jobs/SAST.gitlab-ci.yml`, Container Scanning). | Égalité : les deux font payer la vue consolidée pour un projet privé |
| **Signature des images** (exigée par la politique P4) | cosign « keyless » avec le jeton OIDC du job (`permissions: id-token: write`), action officielle `sigstore/cosign-installer`. | cosign « keyless » avec un jeton OIDC déclaré dans le job (`id_tokens: SIGSTORE_ID_TOKEN`), binaire téléchargé. | Égalité : les deux fournissent une identité OIDC de job, aucune clé privée à gérer |
| **SBOM** | Fichier CycloneDX en artefact, sans affichage. | Rapport `artifacts:reports:cyclonedx` reconnu (liste des dépendances exploitée dans l'offre Ultimate). | GitLab (intégration native) |
| **Conteneurs annexes pour les tests** (Keycloak, ZAP) | `docker run` direct sur la VM, montages de fichiers possibles. | Docker-in-Docker : pas de montage de fichiers du job, il a fallu passer par `docker cp` et des volumes nommés. Le script commun a été écrit pour ce cas le plus contraint. | GitHub |
| **Registre d'images** | GitHub Container Registry (`ghcr.io`), poussé avec le `GITHUB_TOKEN` du job (permission `packages: write`), sans secret à créer. | Registre de conteneurs **intégré au projet**, variables `CI_REGISTRY_*` fournies automatiquement. | Égalité (les deux sans secret à gérer) |
| **Gestion des secrets** | Secrets chiffrés au niveau dépôt, organisation ou **environnement** ; masqués dans les journaux ; `permissions:` du `GITHUB_TOKEN` réglables par job (moindre privilège). Approbation manuelle d'un environnement : gratuite sur dépôt public, payante sur dépôt privé. | Variables CI/CD **protégées** (seulement sur branches protégées), **masquées**, cachées, limitées à un environnement. Jeton de job `CI_JOB_TOKEN` à portée restreinte. | GitLab (variables protégées par branche, natif et gratuit) |
| **Réutilisation et écosystème** | **Marketplace** très riche (des milliers d'actions). Contrepartie : risque de chaîne d'approvisionnement (ex. compromission de `tj-actions/changed-files` en mars 2025) : il faut épingler les versions, idéalement par SHA. | Moins d'éléments prêts à l'emploi, mais des **modèles officiels** maintenus par GitLab (SAST, DAST, Container Scanning…) et le catalogue CI/CD. | GitHub (richesse) ; GitLab (moins de dépendances tierces) |
| **Hébergement et souveraineté** | SaaS (GitHub.com). Auto-hébergement possible avec GitHub Enterprise Server (payant). Runners auto-hébergés possibles. | SaaS (GitLab.com) **ou** GitLab auto-hébergé, y compris l'édition gratuite : tout peut tourner sur un serveur en France. | GitLab |
| **Coût de départ** (à revérifier le jour J) | Minutes illimitées sur les runners standard pour un **dépôt public** ; quota mensuel gratuit pour un dépôt privé (2 000 min sur l'offre Free). | **400 minutes** de calcul par mois sur GitLab.com Free ; vérification du compte (téléphone ou carte) exigée pour utiliser les runners partagés. | GitHub |
| **Miroir et intégration au dépôt** | Le code est déjà sur GitHub : rien à faire. | Le miroir *pull* depuis GitHub est réservé aux offres payantes : on pousse depuis GitHub avec un jeton (workflow `mirror-gitlab.yml`). | GitHub (dans notre situation) |
| **Courbe d'apprentissage** | Concepts simples (workflow, job, step), énormément d'exemples en ligne. | Concepts simples aussi ; Docker-in-Docker et les règles (`rules`, `workflow`) demandent un temps d'adaptation. | Légèrement GitHub |
| **Vision DevSecOps globale** | Briques séparées (Actions, Packages, Security, Projects) intégrées à GitHub. | Une seule plateforme couvre tout le cycle : tickets, code, CI, registre, sécurité, environnements, supervision des déploiements. | GitLab |

### Mesures (pipelines verts du 15/12 sur `main`)

| Mesure | GitHub Actions | GitLab CI |
|---|---|---|
| Durée totale du pipeline vert (7 étapes, version avec Keycloak, DAST et signature) | 5 min 40 s (3 min 50 s avant ces contrôles) | 7 min 15 s (11 jobs, 0 s d'attente en file) |
| Temps avant le premier retour (`lint`) | ≈ 15 s | 28 s |
| Durée de `test-integration` (Docker natif vs dind) | 1 min 40 s (démarrage de Keycloak et ZAP compris) | 2 min 24 s (Docker-in-Docker) |
| Minutes consommées sur le quota | 0 (dépôt public) | ≈ 8 min par pipeline (somme des jobs), soit ≈ 50 pipelines avec les 400 min/mois |

Détail GitLab et captures : `demos/cicd/captures/README-gitlab.md`. Lecture : GitLab est plus lent d'environ 1 min 30 s, surtout à cause de Docker-in-Docker (`test-integration`, `publish-image`) et du démarrage d'un conteneur par job.

## 4. Forces, faiblesses, limites

### GitHub Actions
- **Forces** : runners VM avec Docker natif (Kind, intégration réaliste) ; Marketplace immense ; SARIF standard et onglet Security ; registre GHCR sans secret ; gratuit et illimité pour un dépôt public ; le dépôt de l'équipe est déjà sur GitHub.
- **Faiblesses** : YAML répétitif (checkout, setup, artefacts dans chaque job) ; pas de rapport de tests natif ; la notion d'étape n'existe pas, il faut la reconstruire avec `needs`.
- **Limites** : dépendance à des actions tierces (risque de chaîne d'approvisionnement) ; pas d'auto-hébergement complet sans GitHub Enterprise Server ; sécurité avancée payante sur dépôt privé.

### GitLab CI
- **Forces** : `stages` natifs, pipeline très lisible ; rapports JUnit et couverture intégrés aux MR ; modèles de sécurité officiels ; registre intégré ; variables protégées par branche ; plateforme auto-hébergeable gratuitement (souveraineté).
- **Faiblesses** : Docker-in-Docker obligatoire pour construire et tester des images sur les runners partagés (configuration TLS, mode privilégié, réseau imbriqué) ; quota gratuit limité (400 min/mois) ; miroir depuis GitHub payant.
- **Limites** : les vues consolidées de sécurité (rapport de vulnérabilités, politiques) demandent l'offre Ultimate ; un cluster éphémère dans le runner est difficile, le déploiement réel passe par l'agent Kubernetes.

## 5. Verdict pour Collector

**Nous recommandons GitHub Actions pour la V1 de Collector**, avec GitLab comme alternative crédible si la souveraineté devient prioritaire.

- **Petite équipe, nouvelle (3 développeurs)** : GitHub Actions ne demande aucune infrastructure, ses runners exécutent Docker et Kubernetes sans configuration, et l'équipe y travaille déjà.
- **Sécurité de premier plan** : les deux outils permettent les mêmes contrôles (SAST, SCA, scan d'image) ; GitHub les centralise au format standard SARIF. Nous compensons le risque du Marketplace par l'épinglage des versions, le `permissions:` minimal par job et une revue des actions utilisées.
- **Évolutivité** : GitHub Actions s'étend facilement (runners auto-hébergés dans le cluster, OIDC vers le cloud pour se passer de secrets longs).
- **Quand choisir GitLab ?** Si Collector doit héberger toute sa chaîne en France (données de transactions, exigences d'un partenaire de paiement, RGPD), GitLab auto-hébergé offre une plateforme DevSecOps complète sous son contrôle, ce que GitHub ne permet qu'avec une offre Enterprise.

## 6. Ce qu'on montre en démo pour illustrer ces différences

Voir `demos/cicd/README.md`. Les différences **visibles à l'écran** :
1. Le même commit cassé échoue dans les deux outils, au même stage (`test-unit`), et rien n'est publié.
2. Rapport de tests : onglet **Tests** natif dans GitLab vs résumé écrit à la main dans GitHub.
3. Sécurité : onglet **Security** (SARIF de Semgrep, Gitleaks et Trivy) de GitHub vs rapports en artefacts dans GitLab Free ; signature de l'image vérifiée avant `deploy-dev` dans les deux.
4. Exécution : Kind dans le runner GitHub (vrai rollout) vs `kubeconform` dans GitLab (dind).
5. Les deux fichiers YAML côte à côte : stages natifs vs `needs`, `extends` vs répétition.
