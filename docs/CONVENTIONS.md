# Conventions communes

## 1. Composants de Collector.shop (noms officiels)

> Découpage : D-005 (style d'architecture) et D-008 (regroupement en services physiques). **Tout le monde utilise exactement ces noms**, dans les schémas, les slides et à l'oral.
> Le schéma d'architecture physique (P3) ne mentionne **aucune technologie** : seulement ces composants et leurs interactions.
>
> **Vocabulaire :** un **composant** est une unité logique (une responsabilité métier) ; un **service** est une unité physique, déployée et dotée de sa propre base de données. On dit « le composant Catalogue du Service Annonces », pas « le Service Catalogue ».

### 1.1 Composants logiques

| Composant | Responsabilité | Exigences | Service physique |
|---|---|---|---|
| Application web (front) | Interface acheteur et vendeur : catalogue, espace personnel, chat ; i18n et accessibilité | F2, F3, F14 | Application web |
| Application back-office | Interface d'administration séparée, exposée à part et réservée au rôle `admin` avec MFA : catégories, suppression d'articles ou de vendeurs, modération des annonces et du chat, traitement des alertes de fraude | F4, F16 | Application back-office |
| API Gateway | Point d'entrée unique, routage, contrôle des jetons, limitation de débit | Sécurité | API Gateway |
| Serveur d'autorisation | Inscription, connexion, jetons, rôles. Identité uniquement : aucune donnée métier | F2, F5 | Serveur d'autorisation |
| Catalogue | Catégories (créées par l'admin), recherche, consultation publique sans authentification | F5, F16 | Service Annonces |
| Annonces | Articles, photos, description, prix et frais de port, historique des prix, boutiques des vendeurs | F10, F11, F12 | Service Annonces |
| Contrôle des annonces | Validation automatique avant mise en vente (contenu, photos, prix, **coordonnées personnelles dans la description**), file de modération manuelle pour les cas douteux | F8, F11, F16 | Service Confiance |
| Détection de fraude | Analyse des événements (prix, vendeurs, commandes, avis) ; connecteur vers un outil interne ou acheté | F12, F13 | Service Confiance |
| Profils | Profil utilisateur, centres d'intérêt, statut de vendeur particulier, consentements et droits RGPD (accès, effacement) | F2, F6, F10 | Service Comptes |
| Avis | Notation acheteur ↔ vendeur après une commande, réputation du vendeur | F3, F9 | Service Comptes |
| Recommandations | Recommandations selon les centres d'intérêt (V2 : parcours du catalogue) | F6 | Service Ciblage |
| Publicité | Flux d'articles ciblés vers les sites partenaires, dans le respect des consentements | F15 | Service Ciblage |
| Commandes | Transactions, calcul de la commission de 5 %, suivi des achats et des ventes, historique | F1, F3 | Service Commandes |
| Paiement | Interface avec le prestataire de paiement externe (paiement par carte, reversement au vendeur moins la commission) ; aucune donnée de carte stockée | F1, F8 | Service Paiement |
| Messagerie (chat) | Chat acheteur-vendeur en temps réel, filtrage des coordonnées personnelles, modération | F4, F8 | Service Messagerie |
| Notifications | Abonnements, préférences, notifications dans l'application et par e-mail | F7, F12 | Service Notifications |
| Bus d'événements | Diffusion asynchrone des événements métier (§ 1.3) | Évolutivité | Infrastructure |
| Stockage de fichiers | Photos des articles | F11 | Infrastructure |
| Bases de données | Une par service physique (isolation) | Maintenabilité | Infrastructure |
| Observabilité | Journaux centralisés, métriques, traces, alertes | Fiabilité | Infrastructure |

Systèmes externes : prestataire de paiement, service d'envoi d'e-mails, sites partenaires publicitaires, outil de fraude externe (éventuel).

### 1.2 Services physiques (D-008)

Chaque service physique a sa propre base de données. Les composants d'un même service restent des modules séparés dans le code, pour pouvoir être sortis en service indépendant si le besoin apparaît.

| Service physique | Composants regroupés | Pourquoi ce regroupement (ou cet isolement) |
|---|---|---|
| Service Annonces | Annonces, Catalogue | Mêmes données (articles, catégories, boutiques). C'est aussi le service de démo du contrat C1 |
| Service Confiance | Contrôle des annonces, Détection de fraude | Mêmes règles d'analyse, mêmes événements en entrée, point de branchement unique de l'outil de fraude externe (F13) |
| Service Comptes | Profils, Avis | Données centrées sur l'utilisateur ; la réputation fait partie de l'identité du vendeur (F9) |
| Service Ciblage | Recommandations, Publicité | Mêmes entrées (centres d'intérêt, articles publiés), même évolution prévue en V2 (parcours du catalogue) |
| Service Commandes | Commandes | Cœur transactionnel : cohérence forte des commandes et de la commission |
| Service Paiement | Paiement | Isolé pour réduire le périmètre PCI-DSS au strict minimum |
| Service Messagerie | Messagerie (chat) | Connexions temps réel : profil de charge et mise à l'échelle différents des autres services |
| Service Notifications | Notifications | Traitement asynchrone, pics d'envoi (nouvel article, variation de prix) |

### 1.3 Événements métier

Noms officiels des événements diffusés sur le bus d'événements. Émetteurs et consommateurs sont des composants (§ 1.1).

| Événement | Émis par | Consommé par | Exigences |
|---|---|---|---|
| AnnonceSoumise | Annonces | Contrôle des annonces | F11 |
| AnnonceValidée | Contrôle des annonces | Annonces (mise en vente) | F11 |
| AnnonceRefusée | Contrôle des annonces | Annonces, Notifications (vendeur prévenu) | F11 |
| ArticlePublié | Annonces | Catalogue, Notifications, Recommandations, Publicité, Détection de fraude | F6, F7, F15 |
| PrixModifié | Annonces | Catalogue, Notifications, Détection de fraude | F12 |
| ArticleRetiré | Annonces (vendu, retiré par le vendeur ou par l'admin) | Catalogue, Recommandations, Publicité | F16 |
| CommandePayée | Commandes | Annonces (article vendu), Notifications, Détection de fraude | F1, F3 |
| AvisDéposé | Avis | Détection de fraude, Notifications | F3, F9 |
| AlerteFraude | Détection de fraude | Annonces (suspension préventive), Notifications (alerte aux administrateurs) | F13 |

## 2. Schémas

- **Outil** : **artefacts Claude** (D-007). Chaque schéma est un artefact ; sa source (Mermaid `.mmd`, `.svg` ou `.html`) est copiée dans `schemas/sources/` et son lien est ajouté à l'index de `schemas/README.md`.
- **Nom de fichier** : `PX-sujet.<mmd|svg|html>` → export `schemas/export/PX-sujet.png` (ou `.svg`).
- Quand tu demandes un schéma à Claude, donne-lui ce paragraphe et la palette ci-dessous pour garder un style identique entre les 4 parties.
- **Palette** (identique pour tous) :

| Élément | Couleur de fond | Bordure |
|---|---|---|
| Front et utilisateurs | `#DAE8FC` (bleu clair) | `#6C8EBF` |
| Services métier | `#D5E8D4` (vert clair) | `#82B366` |
| Infrastructure (gateway, bus, stockage, BDD) | `#FFF2CC` (jaune clair) | `#D6B656` |
| Sécurité | `#F8CECC` (rouge clair) | `#B85450` |
| Systèmes externes | `#F5F5F5` (gris), bordure en pointillés | `#666666` |
| Observabilité et outillage | `#E1D5E7` (violet clair) | `#9673A6` |

- Flèche pleine = appel synchrone ; flèche en pointillés = événement asynchrone.
- Police : Helvetica ou Arial, 14 pt minimum. Toujours une **légende** et un **titre**.
- Lisibles en vidéoprojection : 15 à 20 boîtes au maximum par schéma ; sinon, découper.
- **Faits maison**, jamais copiés du web.

## 3. Git

- `main` est protégée : on y entre uniquement par PR, avec au moins 1 relecture.
- Branches : `pX/sujet` (ex. `p3/archi-physique`).
- Commits : `pX: verbe à l'infinitif + objet` (ex. `p2: ajoute étape scan-image`). Pour les fichiers communs : `commun: ...`.
- Aucun secret, aucun kubeconfig, aucun `.env` versionné.
- Issues GitHub = tâches ; une étiquette par partie (`P1`, `P2`, `P3`, `P4`, `commun`).

## 4. Rédaction

- Français, vocabulaire technique précis, phrases courtes.
- Chaque choix est accompagné de sa **justification par le contexte Collector** (« parce que les transactions financières… »).
- Les comparaisons de technologies suivent la même grille : **forces / faiblesses / limites / verdict pour Collector**.
