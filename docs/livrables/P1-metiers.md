# P1 — Les métiers du projet Collector.shop et leurs interactions

> Livrable P1, n° 3 · Critère de la grille : « les métiers nécessaires à la mise en œuvre de l'application sont décrits. Les interactions entre ces métiers sont expliquées » (1 pt).
> Schéma : `schemas/sources/P1-metiers.mmd` (Mermaid, affiché par GitHub) et slide « Les métiers et leurs interactions » du support.

## 1. Point de départ : l'équipe réelle de Collector

Le contexte fixe l'équipe de départ : **2 dirigeants** (anciens chefs de projet IT en ESN, experts de l'événementiel et des objets de collection), **1 responsable administratif et RH**, **1 responsable communication et marketing digital**, et une **équipe IT neuve** de **1 lead developer et 2 développeurs confirmés**. D'autres embauches sont envisagées.

Nous proposons donc des métiers **réalistes pour une start-up**, sans « mouton à 5 pattes » : chaque rôle a un périmètre clair, et certains sont tenus à temps partiel ou par un prestataire tant que la plateforme est petite.

## 2. Les métiers

| # | Métier | Qui chez Collector | Responsabilités | Livrables |
|---|---|---|---|---|
| 1 | **Product Owner (MOA)** | Un des dirigeants | Porte la vision produit, écrit et priorise le backlog, rédige les critères d'acceptation, valide chaque livraison | Backlog, user stories, critères d'acceptation, recette |
| 2 | **Lead developer / architecte** | Le lead developer | Choix d'architecture et de technologies (journal des décisions), revue de code, qualité, accompagnement des développeurs, lien entre le PO et la technique | Décisions d'architecture, contrats d'interface, revues de PR |
| 3 | **Développeur·euse** (back-end et front-end) | Les 2 développeurs confirmés, + 1 recrutement front-end | Développe les fonctionnalités et leurs tests automatisés, corrige les anomalies | Code, tests unitaires et d'intégration, PR |
| 4 | **Ingénieur·e DevOps / SRE** | **Recrutement prioritaire** | Pipeline CI/CD, cluster Kubernetes, déploiements, supervision, sauvegardes, astreinte | Pipeline, manifestes, tableaux de bord, alertes |
| 5 | **Référent·e sécurité** | Prestataire à temps partiel au démarrage, puis interne | Politique de sécurité, analyse de risques, seuils bloquants du pipeline, gestion des incidents, pilotage des audits et du test d'intrusion annuel | Politique, registre des risques, rapports d'incident |
| 6 | **QA / testeur·se** | Porté par les développeurs et le PO en V1, recrutement quand l'équipe grandit | Stratégie de test, tests de bout en bout et de charge, tests d'acceptation avec le PO, suivi de la non-régression | Plan de test, scénarios d'acceptation, rapports de charge |
| 7 | **UX/UI designer** | Freelance | Parcours utilisateur, maquettes, **accessibilité (RGAA / WCAG 2.1 AA)** et internationalisation de l'interface (F14) | Maquettes, système de design, audits d'accessibilité |
| 8 | **Modération et support** | Responsable communication et marketing, puis équipe dédiée | Modère les annonces et le chat (F4, F16), répond aux utilisateurs, remonte les problèmes et les fraudes | Retours utilisateurs, signalements |
| 9 | **DPO (délégué à la protection des données)** | Mutualisé ou externalisé (obligation RGPD, pas un temps plein) | Registre des traitements, conformité RGPD, avis sur les nouvelles fonctionnalités qui touchent aux données personnelles | Registre RGPD, analyses d'impact |

## 3. Les interactions

Le principe : **chaque métier transmet un livrable précis à un autre**, et la boucle se referme par les retours d'exploitation, comme dans le cycle DevSecOps.

| De | Vers | Ce qui circule | Quand |
|---|---|---|---|
| PO | Lead dev, développeurs | User stories priorisées et critères d'acceptation | Planification de chaque itération |
| UX/UI designer | Développeurs, PO | Maquettes accessibles, validées par le PO | Avant le développement d'une fonctionnalité |
| DPO | PO, référent sécurité | Exigences RGPD sur les données personnelles | Dès qu'une story touche aux données |
| Référent sécurité | Lead dev, DevOps | Règles de sécurité et seuils bloquants du pipeline | Mise en place, puis revue mensuelle |
| Lead dev | Développeurs | Décisions d'architecture, revue de chaque PR | En continu |
| Développeurs | Pipeline (DevOps) | Code et tests, via pull request relue | À chaque push |
| DevOps | Développeurs, lead dev | Résultat du pipeline, déploiements, métriques | À chaque pipeline, en continu |
| QA | PO | Résultats des tests d'acceptation et de charge | Avant chaque mise en production |
| PO | DevOps | Autorisation de mise en production (approbation manuelle) | Fin d'itération |
| DevOps | Référent sécurité, développeurs | Alertes de supervision et incidents | En production, 24 h/24 |
| Modération et support | PO, référent sécurité | Retours utilisateurs, signalements de fraude | En continu |
| Tous | PO | Rétrospective : ce qui doit changer dans le backlog ou le processus | Fin d'itération |

## 4. Pourquoi cette organisation

- **Le DevOps est le premier recrutement**, parce que la plateforme repose sur un pipeline et un orchestrateur que l'équipe actuelle ne sait pas exploiter seule (voir la comparaison Kubernetes vs Swarm, P3).
- **La sécurité a un responsable nommé**, même à temps partiel, parce que c'est l'exigence n° 1 du contexte (paiements, données personnelles). Il ne contrôle pas à la fin : il fixe les règles que le pipeline applique à chaque commit.
- **Le PO vient de la direction**, parce que les dirigeants connaissent le marché des objets de collection et ont été chefs de projet IT : ils parlent les deux langues.
- **La qualité est partagée** : en V1, chaque développeur écrit ses tests et le PO valide l'acceptation ; un QA dédié arrive quand la plateforme et l'équipe grandissent.

## 5. Ce qu'il faut savoir dire à l'oral

- La différence entre **MOA** (qui exprime le besoin, ici le PO) et **MOE** (qui réalise : lead dev, développeurs, DevOps).
- Pourquoi un **DevOps** et pas « les développeurs font aussi l'exploitation » : astreinte, sécurité du cluster et supervision sont un métier à part entière.
- Comment ces métiers se retrouvent dans **notre propre groupe** : un responsable par partie (processus, CI/CD, architecture et orchestration, sécurité), des décisions écrites, et des PR relues.

## 6. Pour l'oral individuel

Ce tableau sert de base à la **cartographie des compétences** demandée. L'action de formation la plus utile est **Kubernetes et DevSecOps pour les développeurs**, parce que c'est l'écart entre l'équipe actuelle et la plateforme retenue (Kubernetes, pipeline avec contrôles de sécurité, Keycloak).
