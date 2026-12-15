# Architecture physique de Collector.shop (P3)

Schéma : [tableau blanc](https://claude.ai/artifact/AhVo4sPc5mfA5xBw4a4Gqm) · export
`schemas/export/P3-architecture-physique.png` · source `schemas/sources/P3-architecture-physique.svg`.
Décisions : D-005 (style d'architecture), D-008 (regroupement en services physiques).
Noms officiels : `docs/CONVENTIONS.md` § 1.

Comme l'exige le sujet, le schéma ne cite **aucune technologie** (ni framework, ni SGBD, ni protocole) :
il montre les composants, leurs regroupements et leurs échanges. Les technologies sont choisies et
comparées ailleurs (D-003, D-004, D-009).

## 1. Principes de découpage

1. **Un service par domaine métier**, chacun avec **sa propre base de données** : un service ne lit
   jamais la base d'un autre, il passe par son API ou par ses événements. On peut ainsi faire évoluer,
   déployer et mettre à l'échelle un service sans toucher aux autres.
2. **Regrouper ce qui partage ses données et ses événements** (D-008) : 12 composants métier logiques
   tiennent dans **8 services physiques**. Une équipe de 3 à 4 développeurs ne peut pas exploiter
   12 services ; chaque composant reste un module séparé dans le code, que l'on pourra sortir en service
   indépendant le jour où sa charge le justifie.
3. **Les faits métier passent par un bus d'événements** : l'émetteur publie (« ArticlePublié ») sans
   connaître ses consommateurs. Ajouter une fonctionnalité revient à ajouter un consommateur.
4. **Un seul point d'entrée** (API Gateway) et une **zone interne non exposée** : les services ne sont
   jamais joignables directement depuis Internet.
5. **Isoler ce qui est sensible** : le paiement, l'administration et l'identité ont chacun leur frontière.

## 2. Responsabilité de chaque service physique

| Service physique | Composants | Responsabilité | Données qu'il possède | Exigences |
|---|---|---|---|---|
| Service Annonces | Annonces, Catalogue | Articles (photos, description, prix, frais de port, historique des prix), boutiques des vendeurs, catégories créées par l'admin, recherche, consultation publique | articles, boutiques, catégories ; photos dans le stockage de fichiers | F5, F10, F11, F12, F16 |
| Service Confiance | Contrôle des annonces, Détection de fraude | Validation automatique des annonces avant mise en vente (contenu, photos, prix, coordonnées personnelles dans la description), file de modération ; analyse des prix, vendeurs, commandes et avis ; connecteur vers un outil de fraude interne ou acheté | décisions de contrôle, alertes, règles | F8, F11, F12, F13, F16 |
| Service Comptes | Profils, Avis | Profil, centres d'intérêt, statut de vendeur particulier, consentements et droits RGPD ; notes entre acheteurs et vendeurs, réputation | profils, consentements, avis | F2, F3, F6, F9, F10 |
| Service Ciblage | Recommandations, Publicité | Recommandations selon les centres d'intérêt (V2 : parcours du catalogue) ; flux d'articles ciblés vers les sites partenaires, dans le respect des consentements | profils de recommandation, campagnes | F6, F15 |
| Service Commandes | Commandes | Transactions, commission de 5 %, suivi des achats et des ventes, historique | commandes, commissions | F1, F3 |
| Service Paiement | Paiement | Seule interface avec le prestataire de paiement : paiement par carte, reversement au vendeur moins la commission. **Aucune donnée de carte stockée** | références de transaction du prestataire | F1, F8 |
| Service Messagerie | Messagerie (chat) | Chat acheteur-vendeur en temps réel, filtrage des coordonnées personnelles, modération | conversations | F4, F8 |
| Service Notifications | Notifications | Abonnements, préférences, notifications dans l'application et par e-mail | abonnements, préférences, notifications | F7, F12 |

## 3. Composants transverses

| Composant | Responsabilité |
|---|---|
| Application web | Interface des visiteurs, acheteurs et vendeurs ; internationalisation et accessibilité (F14) |
| Application back-office | Interface d'administration **séparée**, exposée à part, réservée au rôle `admin` avec MFA (F16) |
| API Gateway | Point d'entrée unique : routage, contrôle des jetons, limitation de débit |
| Serveur d'autorisation | Inscription, connexion, jetons, rôles. **Identité seulement** : aucune donnée métier, pour pouvoir changer de fournisseur (Keycloak ou Auth0, D-003) sans migrer de données |
| Bus d'événements | Diffusion asynchrone des 9 événements métier |
| Stockage de fichiers | Photos des articles (F11) |
| Observabilité | Journaux centralisés, métriques, traces et alertes, sur tous les composants |
| Systèmes externes | Prestataire de paiement, service d'envoi d'e-mails, sites partenaires publicitaires, outil de fraude (éventuel) |

## 4. Les échanges, sur trois parcours

**Publier une annonce (F11)**
1. Le vendeur publie : l'Application web appelle le Service Annonces via l'API Gateway.
2. Annonces enregistre l'article « en attente » et publie `AnnonceSoumise`.
3. Le Contrôle des annonces vérifie automatiquement l'annonce et publie `AnnonceValidée` (ou
   `AnnonceRefusée`, dont le vendeur est notifié).
4. Annonces met l'article en vente et publie `ArticlePublié`, que consomment le Catalogue, les
   Notifications, les Recommandations, la Publicité et la Détection de fraude.

**Acheter (F1, F8)**
1. Le Service Commandes vérifie le prix et la disponibilité auprès d'Annonces (appel synchrone).
2. Il demande le paiement au Service Paiement, qui seul parle au prestataire.
3. Une fois le paiement confirmé, Commandes publie `CommandePayée` : Annonces retire l'article
   (`ArticleRetiré`), Notifications prévient les deux parties, la Détection de fraude analyse.

**Variation de prix (F12)**
- Annonces enregistre l'ancien prix dans l'historique et publie `PrixModifié`. Notifications prévient les
  acheteurs abonnés à l'article ; la Détection de fraude reçoit le même événement, comme le demande le sujet.
- Pour les nouveaux articles qui correspondent aux centres d'intérêt d'un acheteur, le Service Ciblage
  désigne les acheteurs à notifier au Service Notifications.

## 5. Pourquoi ce découpage répond aux exigences

| Exigence | Ce que fait l'architecture |
|---|---|
| Évolutivité (« réagir à l'évolution du marché ») | Une nouvelle fonctionnalité (enchères, ventes en direct, bot avant-vente, analyse des ventes) devient un nouveau service ou un nouveau consommateur du bus, sans modifier les émetteurs |
| Sécurité de premier plan (transactions) | Paiement isolé et **non exposé** : seul Commandes l'appelle, aucune donnée de carte n'est stockée, le périmètre PCI-DSS reste minimal. Back-office séparé avec MFA. Serveur d'autorisation sans donnée métier. Services en zone interne derrière l'API Gateway |
| Pas de paiement direct (F8) | Coordonnées personnelles filtrées à deux endroits : le chat (Messagerie) et les descriptions d'annonces (Contrôle des annonces) |
| Disponibilité | Une panne reste locale : si Notifications ou Ciblage tombent, la vente continue ; les événements attendent sur le bus |
| Performance | Le catalogue public, le plus sollicité, se met à l'échelle indépendamment des commandes et du paiement |
| Outil de fraude non décidé (F13) | Un seul point de branchement (Service Confiance), alimenté par les événements : l'outil interne ou acheté se branche sans toucher au reste |
| Contrôle automatisé (F11) | Le contrôle est un consommateur d'événements : il peut être enrichi (règles, outil externe) sans changer la publication |

## 6. Ce qui reste ouvert

- **Outil de fraude** : interne ou acheté (F13) ; l'architecture accepte les deux.
- **Recommandations V2** : suivre le parcours du catalogue demandera un nouvel événement de consultation.
- **Cohérence entre services** : une commande touche Annonces, Commandes et Paiement ; la cohérence est
  assurée par les événements (cohérence à terme), pas par une transaction unique.

## 7. À l'oral (4:30 → 6:00)

- Ouvrir sur la frontière : utilisateurs et fronts à gauche, API Gateway, zone interne non exposée.
- Montrer un regroupement et sa raison (Annonces + Catalogue : mêmes données), puis un isolement
  (Paiement : PCI-DSS).
- Suivre un parcours, « publier une annonce », sur le bus : un événement, cinq consommateurs.
- Conclure : 8 services pour 12 composants, une base chacun, prêts à être séparés si la charge l'exige.
