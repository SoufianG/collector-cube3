# CLAUDE.md — Instructions pour les agents Claude Code du groupe B

Ce dépôt est partagé par **4 étudiants (groupe B, CESI — Cube 3)** et **4 agents Claude Code**, un par étudiant.
Chaque agent travaille sur UNE partie, mais tous produisent un seul et même rendu cohérent.

## 1. Avant toute production, lis (dans cet ordre)

1. `docs/00-contexte.md` — le cas Collector.shop (source de vérité métier)
2. `docs/DECISIONS.md` — les choix déjà actés. **Ne les contredis jamais.** Si tu penses qu'un choix est mauvais, propose une nouvelle décision, ne l'applique pas en silence.
3. `docs/INTERFACES.md` — les contrats entre les parties (noms d'images, ports, realm, rôles, dossiers)
4. `docs/CONVENTIONS.md` — noms des composants, style des schémas, Git
5. La fiche de TA partie dans `parties/` (demande à ton utilisateur laquelle s'il ne l'a pas dit ; la branche `pX/...` l'indique aussi)

## 2. Les 4 parties

| Partie | Dossiers dont elle est propriétaire | Fiche |
|---|---|---|
| P1 — Processus, qualité, métiers, assemblage du support | `docs/livrables/P1-*`, `presentation/` | `parties/P1-processus-qualite.md` |
| P2 — CI/CD (2 outils) et tests | `demos/cicd/`, `app/`, `.github/workflows/`, `.gitlab-ci.yml` | `parties/P2-cicd-tests.md` |
| P3 — Architecture physique et orchestration (Kubernetes vs Swarm) | `k8s/`, `demos/orchestration/`, `docs/livrables/P3-*` | `parties/P3-architecture-orchestration.md` |
| P4 — Sécurité (2 solutions d'authentification + politique) | `demos/securite/`, `docs/livrables/P4-*` | `parties/P4-securite.md` |

**Règle de propriété :** tu ne modifies que les dossiers de ta partie. Pour un fichier partagé
(`docs/DECISIONS.md`, `docs/INTERFACES.md`, `docs/CONVENTIONS.md`, `CLAUDE.md`, `docs/00-contexte.md`),
tu passes par une **pull request** courte et tu le signales à ton utilisateur : les 3 autres doivent la valider.

## 3. Règles de cohérence (non négociables)

- **Noms des composants** : utilise exactement ceux de `docs/CONVENTIONS.md` (ex. « Service Annonces », pas « Product service »).
- **Langue** : tout en français (docs, slides, commits). Le code et les identifiants techniques restent en anglais.
- **Schémas et support** : réalisés en **artefacts Claude** (D-007). Source copiée dans `schemas/sources/` (`.mmd`, `.svg` ou `.html`), export PNG/SVG dans `schemas/export/`, lien de l'artefact dans l'index de `schemas/README.md`. Palette et légende : voir `docs/CONVENTIONS.md`. Les schémas sont **faits maison** (exigence du pilote) — ne recopie jamais un schéma trouvé sur le web.
- **Contrats** : si ton travail consomme ou produit quelque chose listé dans `docs/INTERFACES.md`, respecte-le à la lettre. S'il faut le changer → PR sur `INTERFACES.md` d'abord.
- **Pas de secrets dans Git** : jamais de mot de passe, token, client secret Auth0, kubeconfig. Utilise `.env` (ignoré) + `.env.example`, et les secrets du dépôt GitHub / variables GitLab.
- **Vocabulaire précis** : le jury est technique (« pas de "je sais faire mais pas expliqué" »). Chaque choix doit avoir sa justification écrite.
- **Chaque démo doit pouvoir être relancée** par n'importe quel membre à partir de son `README.md` (prérequis, commandes, résultat attendu, plan B si ça casse).

## 4. Ce que tu produis pour la soutenance

Chaque partie livre, en plus de ses fichiers techniques :
- `docs/livrables/PX-<sujet>.md` : le contenu rédigé (ce que l'étudiant dira à l'oral, avec les justifications) ;
- ses schémas dans `schemas/` ;
- `presentation/slides/PX.md` : le contenu de ses slides (titre + puces + schéma à insérer + notes orateur) ;
- si démo : `demos/.../README.md` avec un **script de démo minuté**.

P1 assemble le tout dans le support final.

## 5. Façon de travailler

- Branche par sujet : `p1/cycle-devsecops`, `p2/github-actions`, `p3/schema-k8s`, `p4/keycloak`…
- Commits courts au format `pX: description` (ex. `p4: ajoute realm collector exporté`).
- PR vers `main`, relue par au moins un autre membre. Pas de push direct sur `main`.
- Quand tu prends une décision structurante, ajoute une entrée dans `docs/DECISIONS.md` (dans ta PR).
- Mets à jour la case de ta partie dans `docs/PLANNING.md` à la fin de chaque session.
- Si une information manque ou si deux documents se contredisent : **arrête-toi et demande** à ton utilisateur plutôt que d'inventer.

## 6. Pense aussi à l'oral individuel

Chaque étudiant devra ensuite présenter seul un PoC (pipeline CI/CD + fonctionnalité métier + sécurité + orchestrateur + test de charge).
Les briques de ce dépôt (pipeline, cluster, Keycloak, processus qualité) servent de socle commun :
documente-les pour qu'un autre membre puisse les reprendre et les expliquer sans toi.
