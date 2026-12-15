# Consignes et grille — résumé

> Sources : `Projet Collaboratif_superviser dev apps logicielles.pdf` et `grille dévaluation Projet collaboratif superviser dev apps logicielles.xlsx`.

## Format de la soutenance de groupe

- 20 min de présentation + 15 min d'échange. **Prévoir au moins 10 min de démos** : bien scénariser.
- Démos **obligatoires** : 2 solutions CI/CD et 2 technologies potentielles pour l'application.
- Schémas dans un support de type PPT. La comparaison des technologies peut être expliquée pendant la démo.
- Le jury est technique : vocabulaire précis exigé.
- **Schémas faits maison** de préférence à des schémas trouvés sur le web. Ne pas reprendre de schémas existants.

## Ce qu'il faut présenter

1. **Processus de développement**
   - Attributs qualité choisis, **définis** et **justifiés** par le contexte.
   - Cycle de vie Dev(Sec)Ops **schématisé**, phases expliquées (développement, tests, intégration, déploiement, monitoring, maintenance…).
   - Métiers clés (développeur, DevOps, architecte, sécurité, MOA…) et **leurs interactions**.
2. **Technologies**
   - Schéma macroscopique de l'**architecture physique** : composants et interactions, **sans** technologies (ni frameworks, ni SGBD, ni protocoles). Responsabilité de chaque composant expliquée à l'oral.
   - Comparaison et **démo de 2 solutions CI/CD** : forces, faiblesses, limites.
   - Comparaison et **démo de 2 solutions techniques** (serveurs d'autorisation, Kubernetes local, frameworks backend, brokers…) : avantages, inconvénients, limites.
   - Schéma de l'**architecture de l'environnement managé** (pour Kubernetes : control plane, etcd, controller manager, worker nodes, kube-proxy, kubelet…).
   - **Types de tests** et leur place dans le pipeline (pas besoin de présenter les outils).
3. **Politique de sécurité**, intégrée au Dev(Sec)Ops, couvrant : inventaire du parc applicatif, scans de sécurité, supervision des applications et de l'infrastructure, analyse et gestion des risques ou des incidents. Montrer l'**amélioration continue** tout au long du cycle de vie.
4. **Organisation**
   - Au début : organisation du groupe (rôles, tâches, outils collaboratifs).
   - À la fin : retour d'expérience (difficultés, solutions, axes d'amélioration).

## Barème collectif (/20)

| Critère | Points | Partie |
|---|---|---|
| Architecture physique : composants principaux et interactions (regroupement en services, liens avec BDD et messagerie) | 2 | P3 |
| 2 plateformes CI/CD expérimentées, démo mettant en avant avantages et inconvénients | 3 | P2 |
| 2 solutions techniques expérimentées, démo mettant en avant avantages et inconvénients | 3 | P4 |
| Schéma du cycle de vie DevSecOps, cohérent, phases expliquées | 2 | P1 |
| Métiers décrits et interactions expliquées | 1 | P1 |
| Architecture interne de l'environnement managé schématisée et expliquée | 2 | P3 |
| Attributs qualité définis et cohérents avec le contexte | 1 | P1 |
| Types de tests correctement positionnés dans le pipeline, liés aux exigences qualité | 2 | P2 |
| Politique de sécurité protégeant le SI, avec amélioration continue | 2 | P4 |
| Organisation du groupe et bilan (points forts, axes d'amélioration) | 1 | P1 |
| Présentation fluide et professionnelle, support adapté à un public IT | 1 | Tous (assemblage P1) |

Conversion : A = 16-20, B = 12-15,99, C = 8-11,99, D = 0-7,99.

## Barème individuel (/12), le même pour chacun

| Critère | Points |
|---|---|
| Participation individuelle et efficacité | 2 |
| Maîtrise des outils | 3 |
| **Réaction face à un imprévu** | **4** |
| Animation, prise en compte de l'auditoire | 2 |
| Réponses aux questions argumentées | 1 |

→ Chacun doit **présenter sa propre partie**, **maîtriser sa démo** et savoir réagir si elle plante (plan B prêt). Chacun doit aussi pouvoir répondre sur les parties des autres.

## Rappel : oral individuel (plus tard)

Chacun présentera seul, en lead developer, un PoC : CI/CD avec au moins 2 types de tests, une fonctionnalité métier avec son backlog, la sécurité (HTTPS, authentification et autorisation, scan), une brique d'observabilité, un orchestrateur, un test de charge en direct, 4 indicateurs qualité et un plan de remédiation. Le travail de groupe en est la base.
