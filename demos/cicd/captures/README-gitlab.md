# Captures — pipeline GitLab CI (plan B de la démo CI/CD)

Premier pipeline GitLab complet, le 15/12/2026, sur `main` (commit `5b36c8c`, fusion de la PR #7).
Projet : `gitlab.com/cesi-group8074051/collector-cube3`, alimenté par le miroir GitHub → GitLab (`.github/workflows/mirror-gitlab.yml`).

| Fichier | Ce qu'il montre |
|---|---|
| `gitlab-pipeline-vert-1-lint-a-scan.png` | Graphe des stages, partie 1 : `lint` → `test-unit` → `sast` (3 jobs) → `build` (+ SBOM) → `scan-image` |
| `gitlab-pipeline-vert-2-sast-a-deploy.png` | Graphe des stages, partie 2 : jusqu'à `test-integration` et `deploy-dev` (+ `publish-image`) |
| `gitlab-tests-71-reussis.png` | Onglet Tests : 71 tests, 0 échec (55 unitaires, 16 d'intégration) |
| `gitlab-jobs-durees.png` | Liste des jobs avec leur durée |

## Mesures

| Job | Durée |
|---|---|
| lint | 28 s |
| test-unit | 26 s |
| sast | 35 s |
| dependency-scan | 21 s |
| secret-scan | 19 s |
| build | 42 s |
| sbom | 14 s |
| scan-image | 36 s |
| test-integration | 2 min 24 |
| deploy-dev | 31 s |
| publish-image | 1 min 31 |
| **Pipeline complet** | **7 min 15** (11 jobs, attente en file : 0 s) |

## Mise en place (rappel)

- Secret GitHub `GITLAB_MIRROR_TOKEN` (jeton GitLab `write_repository`, expire le 31/01/2027) et variable `GITLAB_REPO = cesi-group8074051/collector-cube3`.
- Le compte GitLab qui déclenche les pipelines doit être **vérifié** (téléphone ou carte) pour utiliser les runners partagés de GitLab.com, sinon le pipeline échoue immédiatement avec « Before you can run pipelines, we need to verify your account ». À mentionner dans la comparaison : contrainte propre à GitLab.com Free.
