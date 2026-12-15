# Démo CI/CD — GitHub Actions vs GitLab CI

Propriétaire : **P2** (Ethan). Contrat des étapes : `docs/INTERFACES.md` § C4. Décision : D-002.
Contenu de fond : `docs/livrables/P2-comparaison-cicd.md` et `docs/livrables/P2-tests.md`.
Créneau dans la soutenance : **9:30 → 13:00 (3 min 30)**, voir `presentation/PLAN.md`.

## Prérequis

| Quoi | Pour quoi |
|---|---|
| Accès en écriture au dépôt GitHub `SoufianG/collector-cube3` | pousser la branche de démo |
| Un compte **GitLab.com vérifié** (téléphone ou carte, exigé pour les runners partagés) | pipeline GitLab |
| Node.js 24 et Git | lancer les tests en local (plan B) |
| Docker Desktop (facultatif) | lancer l'image en local (plan B) |

## Mise en place (une seule fois)

### 1. Projet GitLab et miroir

Le miroir *pull* de GitLab est payant : c'est GitHub qui pousse vers GitLab (`.github/workflows/mirror-gitlab.yml`).

1. Sur GitLab.com : **New project → Create blank project**, nom `collector-cube3`, **sans** README (projet vide).
2. GitLab → avatar → **Preferences → Access tokens** : créer un jeton personnel, portée **`write_repository` uniquement**, expiration après la soutenance.
3. Sur GitHub (un **admin** du dépôt, donc Soufian) → **Settings → Secrets and variables → Actions** :
   - onglet *Secrets* : `GITLAB_MIRROR_TOKEN` = le jeton ;
   - onglet *Variables* : `GITLAB_REPO` = `<compte-gitlab>/collector-cube3`.
4. GitHub → **Actions → Miroir GitLab → Run workflow** (ou n'importe quel push). La branche apparaît sur GitLab et son pipeline démarre seul.
5. GitLab → **Settings → CI/CD → Runners** : vérifier que les *instance runners* sont activés.

Aucun secret n'est versionné : le jeton n'existe que dans les secrets GitHub.

### 2. Préparer les pipelines à montrer (la veille)

Un pipeline complet dure plusieurs minutes : on **ne l'attend pas en direct**. On prépare deux exécutions, une rouge et une verte, sur les deux outils.

```bash
git checkout main && git pull
git checkout -b demo/test-casse
# Casser la règle métier F8 : le contrôle ne détecte plus les téléphones
#   dans app/annonces/src/rules.js, remplacer la ligne
#   if (PHONE_FR.test(text)) found.push('telephone');
#   par
#   // if (PHONE_FR.test(text)) found.push('telephone');
npm --prefix app/annonces run test:unit      # vérifier en local : des tests échouent
git commit -am "p2: démo — désactive la détection des téléphones"
git push -u origin demo/test-casse
gh pr create --draft --title "Démo CI/CD : test cassé" --body "Branche de démo, ne pas fusionner."
```

Résultat attendu, dans les deux outils : `lint` vert, **`test-unit` rouge**, toutes les étapes suivantes **ignorées** (rien n'est construit ni publié).

Puis préparer la correction (sans la pousser) :

```bash
git revert --no-edit HEAD    # commit de correction prêt, poussé pendant la démo
```

Et noter les liens d'un pipeline **vert complet** sur `main` dans les deux outils.

### 3. Onglets à ouvrir avant de passer

1. GitHub → PR de démo → onglet *Checks* (pipeline rouge)
2. GitLab → *Build → Pipelines* → pipeline rouge de `demo/test-casse`
3. GitHub → *Actions* → dernier pipeline vert de `main` (graphe des jobs + résumé `test-unit`)
4. GitLab → dernier pipeline vert : graphe des stages + onglet **Tests**
5. GitHub → *Security → Code scanning* (alertes Semgrep / Gitleaks / Trivy, filtrer par outil)
6. GitHub → job `deploy-dev` vert : étapes « N'admettre que l'image signée » et « Déployer et vérifier le rollout » ; job `test-integration` : sortie du scan ZAP
7. Éditeur : `.github/workflows/ci.yml` et `.gitlab-ci.yml` côte à côte
8. Terminal en grande police, positionné sur `demo/test-casse`

## Script de démo (3 min 30)

| Temps | Action à l'écran | Ce qu'on dit |
|---|---|---|
| 0:00 – 0:30 | Schéma `P2-pipeline-tests` | « Un seul service, le Service Annonces, deux outils, **exactement les mêmes 7 étapes** et les mêmes outils dedans. Ce qu'on compare, c'est la plateforme. L'ordre va du contrôle le moins cher au plus cher. » |
| 0:30 – 1:10 | Onglets 1 et 2 : PR rouge dans GitHub, pipeline rouge dans GitLab | « Un développeur a désactivé la détection des téléphones : la règle F8 n'est plus respectée. Dans les deux outils, `test-unit` échoue, et tout ce qui suit est ignoré : **aucune image n'est construite ni publiée**. » Cliquer sur le test en échec : GitLab l'affiche dans l'onglet *Tests*, GitHub dans le journal. |
| 1:10 – 1:25 | Terminal : `git push` du commit de correction | « Je corrige et je pousse : les deux pipelines repartent seuls (GitLab via le miroir). On ne va pas attendre : voici un pipeline vert identique. » |
| 1:25 – 2:15 | Onglets 3 et 4 : pipelines verts | Montrer le séquencement : « GitLab a des **stages natifs**, GitHub reconstruit l'ordre avec `needs`. » Montrer la **couverture** affichée par GitLab et le résumé écrit à la main côté GitHub. Ouvrir `test-integration` : « L'image réelle est testée avec un **vrai Keycloak**, le realm d'Aurore : 200, 401, 403, 201. Puis on lui envoie des jetons piégés, alg=none, signés avec la clé publique : tous refusés. Et ZAP scanne le service en marche. » |
| 2:15 – 2:45 | Onglet 5 puis artefact `trivy-report.json` côté GitLab | « Sécurité : Semgrep, Gitleaks et Trivy publient en SARIF dans l'onglet Security de GitHub. Dans GitLab Free, ce sont des artefacts ; la vue consolidée demande l'offre Ultimate. Les seuils sont ceux de la politique de sécurité : CVE critique ou haute corrigeable = échec. » |
| 2:45 – 3:05 | Onglet 6 | « Avant de déployer, on vérifie la **signature** de l'image : seule celle signée par notre pipeline passe, dans les deux outils, sans aucune clé à gérer. Différence d'exécution : le runner GitHub est une VM avec Docker, on y crée un **vrai cluster Kubernetes éphémère**. Sur GitLab.com, le job tourne dans un conteneur : Docker-in-Docker, et on se limite à valider les manifestes. » |
| 3:05 – 3:30 | Onglet 7 : les deux YAML | Verdict : « Pour Collector V1, **GitHub Actions** : zéro infrastructure, Docker natif, l'équipe y est déjà. **GitLab** si Collector doit tout héberger en France : la plateforme complète s'auto-héberge gratuitement. » |

## Plan B

| Si… | Alors… |
|---|---|
| Le réseau ou un des sites est indisponible | Passer la **vidéo de secours** (`demos/cicd/video/`, hors Git si trop lourde : clé USB) et commenter avec le même script. |
| Le push de correction ne déclenche rien | Ne pas attendre : passer directement aux pipelines verts préparés (« la correction suit le même chemin »). |
| GitLab est en panne ou le quota de minutes est épuisé | Montrer les captures `demos/cicd/captures/` du pipeline GitLab et le fichier `.gitlab-ci.yml`. |
| Une question sur un détail des tests | Lancer en local, en direct : `npm --prefix app/annonces run test:unit` (≈ 5 s, affiche la couverture). |
| Le jury demande la preuve que l'image fonctionne | `docker run --rm -p 8080:8080 -e AUTH_DISABLED=true ghcr.io/soufiang/collector-annonces:latest` puis `curl localhost:8080/api/annonces`. |

**À faire avant J5 :** enregistrer la vidéo de secours (≈ 3 min 30, en suivant le script) et faire les captures des deux pipelines (rouge et vert).

## Commandes utiles

```bash
gh run list --workflow CI --limit 5        # derniers pipelines GitHub
gh run watch                                # suivre un pipeline en direct
gh pr checks                                # état des checks de la PR courante
```
