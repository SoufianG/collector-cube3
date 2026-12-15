# P1 — Processus, qualité, métiers et assemblage

**Responsable :** Soufian Garaoui · **Points visés :** 6/20 (attributs 1 · cycle DevSecOps 2 · métiers 1 · organisation et bilan 1 · présentation 1)
**Rôle transversal :** gardien de la cohérence et assembleur du support final.

## Livrables

| # | Livrable | Fichier |
|---|---|---|
| 1 | Attributs qualité ISO 25010 : **définition**, **justification par le contexte Collector**, exemple d'exigence mesurable | `docs/livrables/P1-attributs-qualite.md` |
| 2 | Schéma du **cycle de vie DevSecOps** (boucle Plan → Code → Build → Test → Release → Deploy → Operate → Monitor), avec les mesures de sécurité de chaque phase | `schemas/sources/P1-cycle-devsecops` (artefact Claude, voir `schemas/README.md`) + texte dans `docs/livrables/P1-cycle-devsecops.md` |
| 3 | **Métiers** (MOA/PO, lead dev/architecte, développeurs, DevOps/SRE, ingénieur sécurité, QA, UX/accessibilité…) : définition et **schéma des interactions** | `docs/livrables/P1-metiers.md` + `schemas/sources/P1-metiers` (artefact Claude, voir `schemas/README.md`) |
| 4 | Slide d'ouverture : **organisation du groupe** (rôles, répartition, outils dont Claude Code et ce dépôt) | `presentation/slides/P1.md` |
| 5 | Slide de clôture : **retour d'expérience** (difficultés, solutions, axes d'amélioration). Collecter les remarques des 3 autres au fil de l'eau dans `docs/livrables/P1-retex.md` | idem |
| 6 | **Support final** : un artefact Claude de type Slides, assemblé à partir de `presentation/slides/*.md` et `schemas/export/`. Lien noté dans `presentation/PLAN.md`, exports PPTX et PDF déposés dans le dépôt | `presentation/Collector-Cube3-GroupeB.pptx` + `.pdf` |
| 7 | Plan minuté de la soutenance et répétitions | `presentation/PLAN.md` |

## Points d'attention (grille)

- Attributs : « soyez clairs sur la définition » et « justifiez pourquoi ils sont essentiels dans le contexte ». Un attribut = une définition ISO + un lien explicite vers une exigence F1-F16 + un indicateur mesurable (cela préparera les 4 indicateurs de l'oral individuel).
- Cycle de vie : **toutes** les phases expliquées, y compris monitoring et maintenance ; DevSecOps = la sécurité dans **chaque** phase, pas une étape à part.
- Métiers : la grille note les **interactions**, pas seulement la liste. Un schéma qui montre qui échange quoi avec qui.
- Pas de « mouton à 5 pattes » : profils réalistes.

## Dépendances

- **Reçoit :** les étapes du pipeline (C4, P2), les contrôles de sécurité par étape (P4), les slides de tous (C5, J5 midi).
- **Fournit :** les attributs qualité (au cadrage J1) → utilisés par P2 (lien tests ↔ qualité) et P4.
- **Démarrage sans attendre :** squelette du cycle DevSecOps avec les étapes C4, complété ensuite.

## Checklist

- [ ] Attributs qualité validés au cadrage (D-006 → ACTÉE)
- [ ] Texte des attributs rédigé
- [ ] Squelette du schéma DevSecOps
- [ ] Schéma DevSecOps complété (pipeline P2 et sécurité P4 intégrés)
- [ ] Métiers et schéma des interactions
- [ ] Slide organisation
- [ ] Retour d'expérience collecté
- [ ] Support assemblé (J5)
- [ ] 2 répétitions chronométrées

## Pour ton oral individuel

Tes livrables donnent directement : les 4 indicateurs qualité, la cartographie des compétences et l'action de formation, et le cycle de vie DevSecOps.
