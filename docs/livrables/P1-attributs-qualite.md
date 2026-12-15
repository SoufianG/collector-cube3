# P1 — Attributs de qualité logicielle de Collector.shop

> Livrable P1, n° 1 · Décision D-006 · Référentiel : **ISO/IEC 25010:2023** (modèle de qualité produit)
> Critère de la grille : « les principaux attributs de qualité logicielle que l'application à développer doit satisfaire sont définis. Ils sont cohérents avec le contexte du sujet » (1 pt).

## 1. Démarche

L'ISO/IEC 25010 décompose la qualité d'un produit logiciel en **9 caractéristiques** : adéquation fonctionnelle, efficacité de performance, compatibilité, capacité d'interaction, fiabilité, sécurité, maintenabilité, flexibilité et sûreté. Chacune se divise en sous-caractéristiques.

Nous n'en retenons pas neuf : nous retenons celles qui découlent **directement d'une exigence du contexte**. Pour chacune, nous donnons :

1. sa **définition** (ISO 25010) et les sous-caractéristiques visées ;
2. sa **justification** par les exigences de Collector (F1 à F16, voir `docs/00-contexte.md`) ;
3. un **objectif mesurable**, qui permet de savoir si l'exigence est tenue et sera suivi dans le pipeline CI/CD et en production.

## 2. Synthèse

| # | Attribut retenu | Caractéristique ISO 25010:2023 | Pourquoi chez Collector, en une phrase | Indicateur principal |
|---|---|---|---|---|
| 1 | **Sécurité** | Security | L'application porte des transactions financières et des données personnelles. | Vulnérabilités critiques ou hautes ouvertes = 0 |
| 2 | **Fiabilité / disponibilité** | Reliability | Chaque minute d'indisponibilité est une vente et une commission perdues, et la confiance des collectionneurs est la base du modèle. | Disponibilité mensuelle ≥ 99,5 % |
| 3 | **Maintenabilité / évolutivité** | Maintainability + Flexibility | La direction veut ajouter vite des fonctionnalités (enchères, live, bot…) avec une petite équipe. | Note de maintenabilité A et couverture ≥ 80 % des lignes |
| 4 | **Performance** | Performance efficiency | Le trafic arrive par pics, autour des salons et des nouveautés. | Temps de réponse p95 < 500 ms en charge cible |
| 5 | **Utilisabilité** (accessibilité et internationalisation) | Interaction capability | L'accessibilité et l'internationalisation sont exigées explicitement (F14), pour un public non technicien. | Score d'accessibilité ≥ 90 et 0 erreur bloquante WCAG 2.1 AA |

## 3. Détail des attributs

### 3.1 Sécurité

**Définition (ISO 25010).** Capacité du produit à protéger les informations et les données, de sorte que personnes et systèmes n'y accèdent qu'au niveau d'autorisation prévu, et à se défendre contre les attaques.
**Sous-caractéristiques visées :** confidentialité, intégrité, non-répudiation, traçabilité (*accountability*), authenticité, résistance.

**Pourquoi c'est essentiel pour Collector :**
- **F8** : paiement par carte uniquement via le site. Toute fraude ou fuite engage directement la responsabilité de Collector. Le contexte le dit : « la sécurité est une exigence de premier plan ».
- **F8 et F4** : le chat doit **empêcher l'échange d'e-mails et de numéros de téléphone**. C'est de la confidentialité, et une protection du modèle économique, puisque la commission de 5 % (F1) disparaît si la vente se conclut hors plateforme.
- **F2 et F16** : trois rôles (acheteur, vendeur, admin) aux droits très différents, donc une autorisation fine.
- **F12 et F13** : la détection de fraude doit recevoir des événements **intègres** et **horodatés**, ce qui relève de la traçabilité et de la non-répudiation.
- Cadre réglementaire : **RGPD** pour les données personnelles, et **PCI-DSS** pour le paiement, que nous déléguons à un prestataire certifié pour ne jamais stocker de données de carte.

**Objectifs mesurables :**

| Indicateur | Cible | Mesuré par |
|---|---|---|
| Vulnérabilités critiques ou hautes ouvertes (code, dépendances, images) | **0** en production ; le pipeline bloque la livraison sinon | Étapes `sast` et `scan-image` du pipeline (C4) |
| Délai de correction d'une vulnérabilité critique | **< 7 jours** | Suivi des alertes de sécurité |
| Points d'API protégés par authentification et autorisation testées | **100 %** des points non publics | Tests d'intégration (401 / 403 / 2xx par rôle) |
| Secrets présents dans le code | **0** | Détection de secrets dans le pipeline |

### 3.2 Fiabilité / disponibilité

**Définition (ISO 25010).** Capacité du produit à remplir ses fonctions dans des conditions données, pendant une durée donnée, sans défaillance.
**Sous-caractéristiques visées :** disponibilité, tolérance aux pannes, capacité de récupération, absence de défauts (*faultlessness*).

**Pourquoi c'est essentiel pour Collector :**
- **F1** : le revenu de Collector, c'est la commission de 5 % prélevée sur chaque transaction. Une indisponibilité est une perte directe de chiffre d'affaires.
- **F8** : un paiement ne doit **jamais être perdu ni doublé** quand un service tombe en plein achat. C'est de la tolérance aux pannes et de la récupération : traitements idempotents, reprise sur erreur.
- **F7 et F12** : les notifications (nouvel article, baisse de prix) ont de la valeur parce qu'elles arrivent à temps. Les perdre, c'est perdre des ventes.
- **F9** : Collector « se charge de la garantie de la qualité du vendeur ». La plateforme vend de la confiance, et une plateforme instable la détruit.
- L'architecture en services avec un bus d'événements (D-005) permet de **dégrader proprement** : si les recommandations tombent, le catalogue et le paiement continuent de fonctionner.

**Objectifs mesurables :**

| Indicateur | Cible | Mesuré par |
|---|---|---|
| Disponibilité mensuelle des parcours critiques (catalogue, achat, paiement) | **≥ 99,5 %**, soit environ 3 h 40 d'indisponibilité maximum par mois | Supervision et sondes de santé (`/health`) |
| Temps moyen de rétablissement (MTTR) | **< 1 h** | Gestion des incidents |
| Taux d'échec des déploiements (indicateur DORA) | **< 15 %** | Historique du pipeline |
| Perte d'événements métier | **0** (livraison au moins une fois, traitements idempotents) | Tests d'intégration et métriques du broker |

### 3.3 Maintenabilité / évolutivité

**Définition (ISO 25010).**
- *Maintenabilité* : degré d'efficacité avec lequel le produit peut être modifié (corrigé, amélioré, adapté) par les personnes chargées de le maintenir.
- *Flexibilité* : capacité du produit à être adapté à l'évolution des besoins, des contextes d'usage ou de l'environnement technique, y compris en montant en charge.

**Sous-caractéristiques visées :** modularité, modifiabilité, testabilité, analysabilité (maintenabilité) ; adaptabilité et **scalabilité** (flexibilité).

**Pourquoi c'est essentiel pour Collector :**
- Le contexte demande que l'architecture **« facilite la mise à jour des fonctionnalités ou l'ajout rapide de nouvelles fonctionnalités »**, et cite les enchères, les ventes en streaming direct, un bot avant-vente et l'analyse des ventes : il faut « pouvoir réagir à l'évolution du marché ».
- **F6** : les recommandations évolueront dès la V2 (prise en compte du parcours). **F13** : l'outil de fraude sera développé en interne ou acheté, ce n'est pas décidé. Ces deux points imposent des **frontières claires entre composants**, qu'on peut remplacer sans tout réécrire.
- L'équipe est **petite et nouvelle** : un lead developer et deux développeurs, avec d'autres embauches prévues. Le code doit pouvoir être compris et repris par de nouveaux arrivants, et des tests automatisés doivent sécuriser chaque modification.
- C'est l'attribut qui protège le projet de la **dette technique** : sans suivi, chaque évolution rapide coûtera plus cher que la précédente.

**Objectifs mesurables :**

| Indicateur | Cible | Mesuré par |
|---|---|---|
| Note de maintenabilité (ratio de dette technique) | **A**, soit une dette inférieure à 5 % du temps de développement | Analyse statique de la qualité, étape `lint` |
| Couverture de tests (lignes / branches) | **≥ 80 % / ≥ 70 %**, seuils bloquants appliqués par le pipeline | Étape `test-unit` |
| Code dupliqué sur le nouveau code | **< 3 %** | Analyse statique |
| Délai entre un commit et sa mise en production (indicateur DORA) | **< 1 jour** | Historique du pipeline |

### 3.4 Performance

**Définition (ISO 25010).** Capacité du produit à remplir ses fonctions dans des délais et avec un débit donnés, en faisant un usage efficace des ressources dans des conditions données.
**Sous-caractéristiques visées :** comportement temporel, utilisation des ressources, capacité.

**Pourquoi c'est essentiel pour Collector :**
- L'**ADN événementiel** de Collector, qui organisait des salons dans plusieurs villes, et sa communication marketing produisent des **pics de trafic** : salon, nouveauté, campagne. Les objets rares partent vite, et un site lent fait perdre la vente au profit d'un concurrent.
- **F5** : le catalogue est public et sans authentification. C'est le parcours le plus sollicité, et la première impression du visiteur.
- **F7 et F12** : un nouvel article ou une baisse de prix peut déclencher des **milliers de notifications** d'un coup. Ce traitement doit être asynchrone pour ne pas ralentir le site.
- Les évolutions annoncées, en particulier les **ventes en streaming direct** et les **enchères**, ajoutent des contraintes de temps réel.
- Les ressources consommées en cloud se paient : une start-up financée par crowdfunding doit tenir la charge **sans surdimensionner**, d'où la mise à l'échelle automatique.

**Objectifs mesurables :**

| Indicateur | Cible | Mesuré par |
|---|---|---|
| Temps de réponse au 95e percentile (catalogue et fiche article) | **< 500 ms** pour 500 utilisateurs simultanés | Test de charge (Siege ou JMeter) |
| Taux d'erreur sous charge | **< 1 %** | Test de charge |
| Tenue d'un pic à 3 fois la charge nominale | Oui, grâce à la mise à l'échelle automatique, sans intervention manuelle | Test de charge et autoscaling Kubernetes (HPA) |
| Délai d'envoi d'une notification après l'événement | **< 1 min** | Métriques du service Notifications |

### 3.5 Utilisabilité (accessibilité et internationalisation)

**Définition (ISO 25010:2023, « capacité d'interaction »).** Capacité du produit à être utilisé par des utilisateurs donnés pour échanger des informations avec lui, via l'interface, afin de réaliser des tâches dans des contextes d'usage variés.
**Sous-caractéristiques visées :** **inclusivité**, qui recouvre l'accessibilité aux personnes en situation de handicap et aux contextes culturels et linguistiques différents ; opérabilité ; facilité d'apprentissage ; protection contre les erreurs de l'utilisateur.

**Pourquoi c'est essentiel pour Collector :**
- **F14** : le contexte exige **l'internationalisation et l'accessibilité**.
- La plateforme vise des **particuliers**, collectionneurs de tous âges et de tous profils, pas des experts. Publier une annonce (photos, description, prix, frais de port, F11) doit être simple, sinon les vendeurs ne publient pas et le catalogue reste vide.
- **Accessibilité** : la directive européenne sur l'accessibilité (*European Accessibility Act*) s'applique au commerce électronique depuis juin 2025. Les micro-entreprises en sont exemptées, ce qui pourrait être le cas de Collector aujourd'hui, mais la croissance visée et l'exigence F14 imposent de viser la conformité dès la V1. Le référentiel français est le RGAA, aligné sur WCAG 2.1 AA.
- **Internationalisation** : prépare l'ouverture à des acheteurs et vendeurs hors de France (langues, devises, formats de date et de prix).

**Objectifs mesurables :**

| Indicateur | Cible | Mesuré par |
|---|---|---|
| Erreurs d'accessibilité bloquantes (WCAG 2.1 AA) sur les parcours clés | **0** | Tests automatisés d'accessibilité dans le pipeline + audit manuel |
| Score d'accessibilité automatique | **≥ 90 / 100** | Outil d'audit de page web |
| Textes de l'interface externalisés pour la traduction | **100 %** ; V1 en français et en anglais | Contrôle dans le pipeline |
| Taux d'abandon du formulaire de publication d'annonce | **< 30 %** | Mesure d'usage en production |

## 4. Attributs non retenus en priorité, et pourquoi

| Caractéristique ISO 25010 | Traitement |
|---|---|
| Adéquation fonctionnelle | Elle va de soi : elle est vérifiée par les **critères d'acceptation** du backlog et les tests fonctionnels. Ce n'est pas un arbitrage d'architecture. |
| Compatibilité | Traitée à travers la maintenabilité : les intégrations (prestataire de paiement, outil de fraude, sites partenaires, e-mail) passent par des **interfaces documentées**. |
| Sûreté (*safety*) | Hors sujet : l'application ne met pas en danger des personnes ou des biens physiques. |

## 5. Lien avec la suite du projet

- **Tests et pipeline (P2)** : chaque indicateur ci-dessus est rattaché à une étape du pipeline (`lint`, `test-unit`, `sast`, `scan-image`, `test-integration`) ou à la supervision. Les types de tests présentés par P2 doivent montrer quel attribut chacun vérifie.
- **Politique de sécurité (P4)** : reprend les indicateurs de sécurité et les inscrit dans la boucle d'amélioration continue.
- **Architecture (P3)** : la fiabilité et la performance justifient l'orchestrateur, les sondes de santé, la mise à l'échelle automatique et le bus d'événements.
- **Dette technique** : suivre ces indicateurs **à chaque pipeline**, et pas une fois par trimestre, rend la dégradation visible dès le commit qui la provoque. Le pipeline refuse un code qui fait baisser la note de maintenabilité ou la couverture, ou qui introduit une vulnérabilité critique. La dette ne s'accumule donc pas en silence.
- **Oral individuel** : les quatre indicateurs demandés pourront être choisis parmi ceux-ci, par exemple disponibilité, p95, note de maintenabilité avec la couverture, et vulnérabilités critiques.

## 6. Ce qu'il faut savoir dire à l'oral

- Pourquoi **ces cinq attributs** : chacun découle d'une exigence écrite du contexte, citée ci-dessus.
- La différence entre **maintenabilité** (modifier facilement) et **flexibilité/scalabilité** (s'adapter et monter en charge).
- Que l'**utilisabilité** s'appelle « capacité d'interaction » depuis la version 2023 de la norme, et que l'**inclusivité** y couvre l'accessibilité.
- Pourquoi **99,5 %** et pas 99,99 % : c'est un objectif réaliste pour une start-up en V1. Chaque « 9 » supplémentaire multiplie le coût de l'infrastructure et de l'astreinte.
