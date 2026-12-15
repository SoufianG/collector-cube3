# P2 — CI/CD (2 solutions) et tests

**Responsable :** Ethan Stevenin · **Points visés :** 5/20 (démo comparative CI/CD 3 · tests dans le pipeline 2)

## Livrables

| # | Livrable | Fichier |
|---|---|---|
| 1 | **Service de démo « Annonces »** minimal, conforme au contrat C1, avec des tests unitaires et d'intégration | `app/annonces/` |
| 2 | Pipeline **GitHub Actions** (étapes C4) | `.github/workflows/ci.yml` |
| 3 | Pipeline **GitLab CI** équivalent (mêmes étapes) | `.gitlab-ci.yml` + miroir du dépôt sur GitLab.com |
| 4 | **Comparaison** forces / faiblesses / limites / verdict pour Collector (hébergement, runners, coût, sécurité des secrets, registre intégré, scans natifs, courbe d'apprentissage, écosystème…) | `docs/livrables/P2-comparaison-cicd.md` |
| 5 | **Types de tests** et leur place dans le pipeline, reliés aux attributs qualité (unitaires, intégration, SAST, scan de dépendances et d'image, end-to-end, charge et performance, DAST, accessibilité) | `docs/livrables/P2-tests.md` + `schemas/sources/P2-pipeline-tests` (artefact Claude, voir `schemas/README.md`) |
| 6 | **Script de démo** minuté (environ 4 min) + plan B | `demos/cicd/README.md` |
| 7 | Slides | `presentation/slides/P2.md` |

## Idée de démo (à adapter)

1. Ouvrir une PR qui casse un test → le pipeline échoue dans les **deux** outils (on montre l'onglet de chacun).
2. Corriger → le pipeline passe : lint, tests, SAST, build, scan d'image, intégration.
3. Comparer en direct : durée, lisibilité des journaux, gestion des secrets, rapport de sécurité, registre d'images.

## Points d'attention (grille)

- « Leur démonstration met en avant les avantages et inconvénients de chacune » → la démo doit **montrer** des différences, pas seulement « ça marche deux fois ».
- Les tests : la grille attend la **position** dans le pipeline et le **lien avec les exigences qualité**. Les outils ne sont pas demandés (mais aident pour l'oral individuel).
- Mêmes étapes, mêmes noms dans les deux outils (contrat C4), pour une comparaison honnête.
- Secrets uniquement dans les secrets GitHub / variables GitLab protégées.

## Dépendances

- **Reçoit :** les attributs qualité (cadrage), `OIDC_ISSUER_URL` de P4 (C2), le cluster de P3 (C3) pour `deploy-dev`.
- **Fournit :** l'image du service (C1) et les étapes du pipeline (C4) à P1, P3 et P4.
- **Démarrage sans attendre :** `AUTH_DISABLED=true` ; `deploy-dev` simulé (`kubectl apply --dry-run=client` ou déploiement sur un Kind éphémère dans le runner).

## Checklist

- [x] D-002 actée (choix des 2 outils)
- [x] Service Annonces + tests
- [ ] Pipeline GitHub Actions vert
- [ ] Miroir GitLab + pipeline GitLab vert
- [x] Comparaison rédigée (mesures à relever)
- [x] Doc tests + schéma du pipeline
- [ ] Script de démo (fait) + vidéo de secours enregistrée
- [ ] Slides livrées à P1 (J5 midi)

## Pour ton oral individuel

Le pipeline et le service Annonces sont la base du PoC : la fonctionnalité métier, au moins 2 types de tests et le scan de vulnérabilités.
