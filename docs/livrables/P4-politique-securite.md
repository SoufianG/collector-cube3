# P4 — Politique de sécurité du SI de Collector

> Livrable P4 n° 4 et 5 · Schéma : `schemas/export/P4-politique-securite.png`
> Grille : « Politique de sécurité protégeant le SI, avec amélioration continue » (2 pts).
> Consigne : intégrée au DevSecOps, couvrant l'inventaire du parc applicatif, les scans de sécurité, la supervision des applications et de l'infrastructure, l'analyse et la gestion des risques et des incidents, et l'**amélioration continue** tout au long du cycle de vie.

## 1. Objet et périmètre

Cette politique protège **tout le système d'information** de Collector, pas seulement Collector.shop :

| Domaine | Contenu |
|---|---|
| Application Collector.shop | Services (`docs/CONVENTIONS.md` § 1), Serveur d'autorisation (Keycloak), API Gateway, bus d'événements, bases de données, stockage de fichiers |
| Plateforme | Cluster Kubernetes, registre d'images, pipelines CI/CD (GitHub Actions, GitLab CI), dépôt Git |
| SI existant | Office 365 Business Standard (Exchange, Teams, SharePoint, OneDrive), Power BI, Adobe Creative Cloud, site vitrine WordPress chez un hébergeur français |
| Postes et réseau | Portables Windows 11, Mac de graphisme, wifi de l'incubateur |
| Tiers | Prestataire de paiement, service d'envoi d'e-mails, hébergeurs, sites partenaires publicitaires, outil de fraude éventuel |

**Principes directeurs :**
- **Sécurité dès la conception** et **« shift left »** : les contrôles sont automatisés au plus tôt dans le pipeline.
- **Défense en profondeur** : aucune mesure n'est seule (ex. jeton vérifié à l'API Gateway **et** dans le service).
- **Moindre privilège** : chaque personne, service et pipeline n'a que les droits nécessaires.
- **Zéro confiance** : le réseau de l'incubateur et le réseau du cluster ne sont pas considérés comme sûrs.
- **Amélioration continue** : la politique suit une boucle PDCA mesurée par des indicateurs (§ 12).

**Référentiels :** Guide d'hygiène informatique de l'ANSSI (42 mesures) comme socle, méthode **EBIOS Risk Manager** pour les risques, **OWASP** (Top 10, ASVS) pour le développement, **RGPD**, **PCI-DSS** (périmètre réduit, § 7). Cible à 2-3 ans : démarche alignée sur **ISO/IEC 27001**.

## 2. Organisation et responsabilités

| Rôle | Porté par | Responsabilités sécurité |
|---|---|---|
| Direction | Les 2 dirigeants | Valide la politique, le niveau de risque accepté et le budget ; décide en cas d'incident majeur |
| Référent sécurité (RSSI à temps partiel) | Lead developer | Tient la politique, l'analyse de risques et les indicateurs ; anime la revue mensuelle |
| Security champion | Un développeur (tournant) | Relit les PR sensibles, trie les alertes des scans, forme l'équipe |
| DevOps | Équipe IT | Pipeline, cluster, sauvegardes, supervision, correctifs |
| DPO | Externe (mutualisé) | Registre des traitements, AIPD, relation avec la CNIL |
| Responsable administratif | RH / admin | Arrivées et départs (création et suppression des comptes), charte informatique |
| Tous | Chaque collaborateur | Charte signée, MFA, signalement de tout incident |

## 3. Inventaire du parc applicatif

On ne protège bien que ce que l'on connaît. L'inventaire est un **fichier versionné** (`inventaire.yaml` dans un dépôt dédié), mis à jour à chaque arrivée d'outil ou de service et revu chaque trimestre. Pour chaque actif : propriétaire, données traitées, criticité **DICP** (Disponibilité, Intégrité, Confidentialité, Preuve, de 1 à 4), exposition, mesures.

| Actif | Données | D | I | C | P | Exposition | Mesures clés |
|---|---|---|---|---|---|---|---|
| Services Collector.shop (Commandes, Paiement, Messagerie…) | Personnelles, transactions | 4 | 4 | 4 | 4 | Internet via API Gateway | Pipeline DevSecOps, jetons, TLS, supervision |
| Serveur d'autorisation (Keycloak) | Identités, hachages de mots de passe | 4 | 4 | 4 | 4 | Internet | MFA, brute force, mises à jour mensuelles, sauvegarde |
| Bases de données | Personnelles | 3 | 4 | 4 | 3 | Interne au cluster | Une par service, chiffrement, sauvegarde testée |
| Cluster Kubernetes, registre, CI/CD | Code, images, secrets | 3 | 4 | 4 | 3 | Console cloud, Git | MFA, RBAC, branches protégées, secrets chiffrés |
| Office 365 / Exchange / Power BI | E-mails, documents, chiffres d'affaires | 3 | 3 | 3 | 2 | Internet (SaaS) | MFA Entra ID, accès conditionnel, sauvegarde tierce |
| Site vitrine WordPress | Contenus publics, formulaire de contact | 2 | 3 | 1 | 1 | Internet | Mises à jour automatiques, extensions limitées, WAF de l'hébergeur, MFA admin |
| Adobe Creative Cloud | Visuels marketing | 1 | 2 | 2 | 1 | SaaS | Comptes nominatifs, SSO si possible |
| Postes Windows 11 et Mac | Tout | 2 | 3 | 3 | 1 | Wifi incubateur, mobilité | Chiffrement (BitLocker / FileVault), EDR, mises à jour, pas de droits admin |
| Wifi de l'incubateur | — | 2 | 2 | 2 | 1 | Partagé | Considéré hostile : VPN ou accès zéro confiance aux consoles |

En complément, chaque image du pipeline produit une **SBOM** (liste de ses composants logiciels) : on sait immédiatement quels services sont touchés par une nouvelle CVE (ex. Log4Shell).

## 4. Analyse des risques

Méthode : **EBIOS Risk Manager** simplifiée (ateliers 1 à 5 en une demi-journée par an, plus une revue courte à chaque nouvelle fonctionnalité majeure : enchères, streaming, bot…).

- **Valeurs métier** : la confiance des acheteurs et vendeurs, les paiements et la commission de 5 %, les données personnelles, la disponibilité de la place de marché.
- **Sources de risque** : fraudeurs (faux vendeurs, contournement de la commission), cybercriminels (rançongiciel, vol de données), concurrents (scraping), employé négligent, fournisseur compromis.

Matrice **probabilité × impact** (1 à 4), risque = P × I ; au-dessus de 8, traitement obligatoire avant mise en production.

| # | Scénario | P | I | Risque | Traitement |
|---|---|---|---|---|---|
| R1 | Prise de contrôle d'un compte vendeur (mot de passe réutilisé) → fausses annonces, détournement de ventes | 3 | 4 | **12** | MFA obligatoire pour vendeurs et admins, brute force, détection de mots de passe compromis, alerte sur connexion inhabituelle |
| R2 | Fuite de données personnelles (injection, contrôle d'accès cassé) | 2 | 4 | **8** | SAST + DAST, contrôle du rôle **et** du propriétaire dans chaque service, chiffrement, journalisation des accès |
| R3 | Contournement du paiement via le chat (échange d'e-mail ou téléphone, F8) | 3 | 3 | **9** | Filtrage des coordonnées dans le Service Messagerie, modération, signalements, Service Confiance (module Détection de fraude) |
| R4 | Dépendance open source vulnérable ou piégée (chaîne d'approvisionnement) | 3 | 3 | **9** | SCA + scan d'image bloquants, SBOM, versions épinglées, Dependabot / Renovate, signature des images |
| R5 | Secret (clé de paiement, mot de passe de base) publié dans Git | 2 | 4 | **8** | Détection de secrets (pre-commit + pipeline), gestionnaire de secrets, rotation immédiate |
| R6 | Rançongiciel via hameçonnage sur un poste → Office 365 et SharePoint chiffrés | 2 | 3 | 6 | EDR, MFA, sensibilisation, sauvegarde O365 tierce, postes sans droits admin |
| R7 | Défiguration ou piratage du site WordPress (extension vulnérable) | 3 | 2 | 6 | Mises à jour automatiques, extensions réduites au minimum, MFA admin, sauvegarde de l'hébergeur |
| R8 | Indisponibilité (panne, pic de trafic, déni de service) | 2 | 3 | 6 | Réplicas + autoscaling (P3), limitation de débit à l'API Gateway, protection anti-DDoS de l'hébergeur |
| R9 | Fraude au prix (articles à prix aberrant, blanchiment) | 3 | 3 | **9** | Événement « PrixModifié » → Service Confiance (module Détection de fraude) (F12, F13), contrôle des annonces (F11) |

Le registre des risques est revu à chaque revue mensuelle (§ 12) ; un risque résiduel n'est accepté que par la direction, par écrit.

## 5. La sécurité dans le pipeline (contrôles par étape)

Étapes **identiques dans GitHub Actions et GitLab CI** (contrat C4). Les contrôles en **gras** sont **bloquants** : le pipeline échoue et rien n'est déployé.

| Moment | Étape C4 | Contrôle de sécurité | Seuil |
|---|---|---|---|
| Poste du développeur | — | Hook pre-commit de détection de secrets ; extension IDE SAST | Commit refusé si secret |
| Pull request | — | Branche `main` protégée, **1 relecture obligatoire**, checklist sécurité dans le modèle de PR, commits signés | Pas de fusion sans relecture |
| Intégration | 1. `lint` | Règles de sécurité du linter (ex. `eval`, injections évidentes) | Erreur = échec |
| | 2. `test-unit` | Tests des règles d'autorisation (401 / 403 / 201) | **Échec d'un test = échec** |
| | 3. `sast` | **Analyse statique** du code + **détection de secrets** dans l'historique + **SCA** (dépendances vulnérables) | **Gravité critique ou haute = échec** |
| Construction | 4. `build` | Dockerfile durci : image de base minimale, utilisateur non-root, pas de secret dans les couches ; génération de la **SBOM** | — |
| | 5. `scan-image` | **Scan de vulnérabilités de l'image** (OS + bibliothèques), **signature** de l'image | **CVE critique ou haute corrigeable = échec** |
| Test | 6. `test-integration` | Service démarré avec un vrai émetteur OIDC : scénario 401 / 403 / 201 ; **DAST** de base (scan passif OWASP ZAP) | **Alerte haute = échec** |
| Déploiement | 7. `deploy-dev` | Validation des manifestes (non-root, ressources limitées, pas de privilèges), **seules les images signées** du registre sont admises, secrets injectés depuis le gestionnaire de secrets | **Manifeste non conforme = refus** |
| Production | (après dev) | Approbation manuelle, déploiement progressif, retour arrière automatique si les sondes échouent | — |
| Exploitation | — | Scan **quotidien** des images déjà en production (nouvelles CVE), DAST complet hebdomadaire, test d'intrusion externe annuel | Ticket automatique, délai selon gravité (§ 12) |

Une exception à un seuil (faux positif, correctif indisponible) est **documentée dans le dépôt**, avec une date d'expiration, et validée par le référent sécurité.

## 6. Identités et accès

- **Clients de Collector.shop** : Serveur d'autorisation Keycloak (voir `P4-comparaison-auth.md`) ; OIDC, code + PKCE ; jetons de 5 min ; rôles `acheteur`, `vendeur`, `admin` ; **MFA obligatoire** pour `vendeur` et `admin`, proposé aux acheteurs ; politique de mot de passe (12 caractères), protection brute force, journal des événements de connexion.
- **Collaborateurs** : un compte nominatif par personne (pas de compte partagé), **MFA partout** (Entra ID pour Office 365, GitHub, GitLab, console cloud, hébergeur WordPress), SSO quand l'outil le permet ; accès conditionnel (poste conforme). La licence Office 365 Business Premium est recommandée : elle ajoute Intune (gestion des postes) et Defender for Business (EDR).
- **Moindre privilège** : rôles Kubernetes par namespace, jetons de CI à portée minimale et durée courte (OIDC entre la CI et le cloud plutôt que des clés longues), comptes d'administration séparés des comptes du quotidien.
- **Cycle de vie** : création à l'arrivée et suppression le jour du départ (procédure RH) ; **revue trimestrielle des accès** (qui a quel droit, pourquoi).

## 7. Données, RGPD et paiement

- **Registre des traitements** tenu avec le DPO : comptes, annonces, commandes, chat, notifications, recommandations, publicité ciblée (F15 : consentement requis), détection de fraude.
- **AIPD** (analyse d'impact) obligatoire avant la mise en production de la détection de fraude et du filtrage du chat (profilage, surveillance des échanges).
- **Minimisation et conservation** : on ne collecte que le nécessaire ; durées définies par traitement (proposition : messages du chat conservés 12 mois après la fin de la transaction, pour la gestion des litiges, puis supprimés) ; droit à l'effacement outillé.
- **Chiffrement** : TLS 1.2 minimum partout (certificats automatiques), chiffrement des bases et des sauvegardes.
- **Paiement (PCI-DSS)** : aucune donnée de carte ne transite ni n'est stockée chez nous ; le Service Paiement redirige vers le prestataire (page ou champs hébergés par lui) → périmètre PCI-DSS minimal (questionnaire d'auto-évaluation **SAQ A**). Les notifications du prestataire (webhooks) sont **signées et vérifiées**.

## 8. Gestion des secrets

- **Jamais dans Git** : `.env` ignoré, `.env.example` versionné ; détection automatique (pre-commit + étape `sast`).
- CI : secrets chiffrés de GitHub et variables masquées et protégées de GitLab, accessibles seulement aux branches protégées.
- Cluster : secrets Kubernetes chiffrés au repos ; cible : gestionnaire de secrets centralisé (ex. Vault ou celui du cloud) synchronisé dans le cluster.
- **Rotation** : immédiate en cas de fuite, sinon annuelle ; procédure écrite et testée.

## 9. Supervision des applications et de l'infrastructure

Composant **Observabilité** (`docs/CONVENTIONS.md`) : journaux centralisés, métriques, traces, alertes.

| Source | Ce qu'on surveille | Exemple d'alerte |
|---|---|---|
| API Gateway et services | Taux de 401 / 403 / 5xx, latence, débit | Pic de 401 sur une IP → tentative de force brute |
| Serveur d'autorisation | Événements `LOGIN_ERROR`, verrouillages, actions d'administration, `/health/ready`, métriques | > 20 échecs de connexion par minute ; changement de rôle `admin` |
| Cluster | Journaux d'audit de l'API Kubernetes, redémarrages de pods, consommation | Création d'un pod privilégié, `exec` dans un pod en production |
| Pipeline et registre | Échecs de sécurité, exceptions accordées, images non signées | Contournement d'une protection de branche |
| Office 365 | Journal d'audit, connexions risquées, règles de transfert de courrier | Connexion depuis un pays inhabituel, transfert automatique vers l'extérieur |
| WordPress | Disponibilité, intégrité des fichiers, connexions admin | Modification de fichier hors mise à jour |
| Postes | EDR | Détection de rançongiciel |

Les journaux de sécurité sont conservés **1 an** (6 mois en ligne), horodatés, en lecture seule pour l'équipe ; ils sont une **preuve** (critère P de DICP).

## 10. Sauvegardes et continuité

- Règle **3-2-1** : 3 copies, 2 supports, 1 hors site (et une copie non modifiable contre les rançongiciels).
- Bases de données : restauration à un instant donné ; **RPO 15 min, RTO 4 h** pour les services de transaction.
- Serveur d'autorisation : base sauvegardée + export du realm versionné.
- Office 365 : sauvegarde tierce (la rétention de Microsoft ne remplace pas une sauvegarde).
- **Test de restauration trimestriel**, chronométré ; un échec est traité comme un incident.

## 11. Gestion des incidents

Processus en 6 étapes, inspiré du NIST SP 800-61 :

1. **Préparation** : fiches réflexes (compte compromis, fuite de secret, rançongiciel, fuite de données, indisponibilité), contacts (hébergeur, prestataire de paiement, CERT-FR, CNIL, assureur cyber), astreinte.
2. **Détection et qualification** : alerte de la supervision ou signalement (adresse `securite@`, formulaire public de divulgation responsable) ; gravité de 1 à 4.
3. **Confinement** : désactiver le compte, révoquer les sessions et les jetons, faire tourner le secret, isoler le pod ou le poste.
4. **Éradication** : correctif, image reconstruite par le pipeline, recherche d'autres traces.
5. **Rétablissement** : redéploiement, restauration si besoin, surveillance renforcée.
6. **Retour d'expérience** sous 5 jours, **sans recherche de coupable** : cause racine, actions correctives avec responsable et date → elles alimentent la boucle PDCA.

**Obligations** : violation de données personnelles → notification à la **CNIL sous 72 h** (RGPD art. 33) et aux personnes concernées si le risque est élevé ; information du prestataire de paiement si la fraude est concernée ; dépôt de plainte si nécessaire.

## 12. Amélioration continue (PDCA)

La politique n'est pas un document figé : elle tourne en boucle **Plan → Do → Check → Act**, à deux vitesses.

| Phase | Ce qu'on fait | Quand |
|---|---|---|
| **Plan** | Analyse de risques (§ 4), mise à jour de l'inventaire, choix des seuils du pipeline, plan d'action sécurité dans le backlog | Annuelle + à chaque nouvelle fonctionnalité majeure |
| **Do** | Contrôles automatiques du pipeline (§ 5), correctifs, formation, configuration as code | En continu, à chaque commit |
| **Check** | Indicateurs ci-dessous, revue des alertes, test de restauration, DAST, test d'intrusion | Revue sécurité mensuelle (30 min) ; audit annuel |
| **Act** | Actions correctives issues des retours d'expérience et des indicateurs : nouvelle règle SAST, seuil durci, fiche réflexe ajoutée, formation ciblée | À la fin de chaque revue ; suivies comme des tickets |

**Indicateurs de sécurité** (tableau de bord mensuel) :

| Indicateur | Cible |
|---|---|
| Délai de correction des vulnérabilités (critique / haute / moyenne) | 7 j / 30 j / 90 j |
| Images en production sans CVE critique connue | 100 % |
| Pipelines passés sans exception de sécurité | > 95 % |
| Comptes à privilèges (vendeurs, admins, collaborateurs) avec MFA | 100 % |
| Secrets détectés dans Git | 0 (et rotation sous 24 h sinon) |
| Tests de restauration réussis | 4 / 4 par an |
| Délai moyen de détection et de résolution des incidents | En baisse d'un trimestre à l'autre |
| Taux de clic à la campagne d'hameçonnage simulée | < 5 % |

**Sensibilisation** : formation à l'arrivée et annuelle pour tous (hameçonnage, mots de passe, signalement) ; formation OWASP Top 10 pour les développeurs ; le security champion change chaque trimestre pour diffuser les compétences.

## 13. Ce que la démo et le dépôt montrent déjà

- Authentification et autorisation centralisées, jetons courts et signés, vérification de l'émetteur, de l'audience et du rôle (démo Keycloak vs Auth0).
- Configuration du Serveur d'autorisation **versionnée et relue en PR** ; mots de passe hors de Git.
- Politique de mot de passe, protection brute force et journal des événements activés dans le realm `collector`.
- Manifeste Kubernetes durci : utilisateur non-root, privilèges retirés, ressources limitées, sondes de santé.
- Étapes de sécurité du pipeline (`sast`, `scan-image`, `deploy-dev`) portées par P2 dans les deux outils CI/CD.
