# Conventions communes

## 1. Composants de Collector.shop (noms officiels)

> Proposition à valider au lancement (D-005). **Tout le monde utilise exactement ces noms**, dans les schémas, les slides et à l'oral.
> Le schéma d'architecture physique (P3) ne mentionne **aucune technologie** : seulement ces composants et leurs interactions.

| Composant | Responsabilité | Exigences |
|---|---|---|
| Application web (front) | Interface acheteur, vendeur et admin ; i18n et accessibilité | F2, F14 |
| API Gateway | Point d'entrée unique, routage, contrôle des jetons, limitation de débit | Sécurité |
| Serveur d'autorisation | Inscription, connexion, jetons, rôles | F2, F5 |
| Service Catalogue | Catégories (créées par l'admin), recherche, consultation publique | F5, F16 |
| Service Annonces | Articles, photos, prix, boutiques des vendeurs ; émet « ArticlePublié » et « PrixModifié » | F10, F11, F12 |
| Service Contrôle des annonces | Validation automatique des annonces avant mise en vente, puis modération manuelle | F11, F16 |
| Service Commandes | Transactions, calcul de la commission de 5 %, suivi achats et ventes, historique | F1, F3 |
| Service Paiement | Interface avec le prestataire de paiement externe ; aucune donnée de carte stockée | F8 |
| Service Messagerie (chat) | Chat acheteur-vendeur, filtrage des données personnelles, modération | F4, F8 |
| Service Notifications | Abonnements, préférences, notifications dans l'application et par e-mail | F7, F12 |
| Service Recommandations | Recommandations selon les centres d'intérêt (V2 : parcours) | F6 |
| Service Avis | Notation acheteur ↔ vendeur | F3, F9 |
| Service Détection de fraude | Reçoit les événements (prix, vendeurs) ; connecteur vers un outil interne ou acheté | F12, F13 |
| Service Publicité | Flux d'articles vers les sites partenaires | F15 |
| Back-office | Administration : catégories, suppression d'articles ou de vendeurs, modération | F16 |
| Bus d'événements | Diffusion asynchrone des événements métier | Évolutivité |
| Stockage de fichiers | Photos des articles | F11 |
| Bases de données | Une par service (isolation) | Maintenabilité |
| Observabilité | Journaux centralisés, métriques, traces, alertes | Fiabilité |

Systèmes externes : prestataire de paiement, service d'envoi d'e-mails, sites partenaires publicitaires, outil de fraude externe (éventuel).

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
