# Contexte — Collector.shop

> Résumé fidèle du document `contexte_Collector.pdf` (V1 du 04/03/2025). En cas de doute, le PDF fait foi.
> Le sujet est fictif : on peut **ajouter** des exigences tant qu'elles ne contredisent pas ce contexte.

## L'entreprise

- Start-up française de 5 ans, auparavant dans l'**événementiel** (salons d'objets de collection « du quotidien » dans plusieurs villes : baskets en édition limitée, posters dédicacés, figurines Star Wars originales, cassettes…). Partenariats avec les mairies, les commerces locaux et les collectionneurs.
- A levé des fonds par **crowdfunding** pour lancer une application web de vente d'objets de collection **entre particuliers**.
- Hors cible : le luxe et la brocante classique.
- 2 dirigeant·e·s spécialistes de l'événementiel, anciens chefs de projet IT en ESN ; un responsable administratif et RH ; une responsable communication et marketing digital.
- **Équipe IT nouvelle** : un·e lead developer, deux développeur·euse·s confirmé·e·s (5 ans d'expérience). D'autres embauches sont envisagées.
  - Pour le projet de groupe, **l'équipe IT, c'est nous**. Pour l'oral individuel, chacun est le lead developer.
- SI limité : Office 365 Business Standard, Power BI, Exchange, Adobe Creative Cloud, portables Windows 11, un Mac pour le graphisme, wifi de l'incubateur, site vitrine WordPress chez un hébergeur français.

## Exigences fonctionnelles

| # | Exigence |
|---|---|
| F1 | Vente en ligne d'objets de collection entre particuliers ; **commission de 5 %** sur chaque transaction. |
| F2 | Profils **acheteur** et **vendeur** (un acheteur peut aussi être vendeur) + rôle **admin** (back-office). |
| F3 | Espace personnel : achats et ventes en cours, notation de l'autre partie, historique, notifications abonnées. |
| F4 | **Chat** acheteur-vendeur accessible depuis l'espace personnel ; l'admin peut modérer. |
| F5 | Inscription obligatoire pour acheter ou vendre ; **catalogue consultable sans authentification**. |
| F6 | **Recommandations** selon les centres d'intérêt paramétrés dans le profil (V2 : aussi selon le parcours du catalogue). |
| F7 | **Notifications** : nouvel article particulier, nouvel article correspondant à un centre d'intérêt. Type réglable par l'acheteur. Listées dans l'espace personnel et envoyables par e-mail. |
| F8 | **Paiement uniquement via le site**, par carte bancaire en V1. Paiements directs interdits → le système doit **empêcher l'échange d'informations personnelles** (e-mail, téléphone), notamment dans le chat. |
| F9 | Collector garantit la qualité du vendeur et de ses produits. |
| F10 | Un vendeur peut créer **plusieurs boutiques**, mais il est clairement identifié comme vendeur particulier. |
| F11 | Article : photos, description précise, prix, frais de port éventuels. **Mise en vente après contrôle** par Collector, **automatisé au maximum**. |
| F12 | **Variation de prix** : l'information est collectée, les acheteurs intéressés sont notifiés, et un composant back-office de **détection de fraude** la reçoit aussi. |
| F13 | Intégration avec un outil de **détection de fraude ou d'anomalie** (prix trop élevé, vendeur suspect), développé en interne ou acheté : non décidé. |
| F14 | **Internationalisation** et **accessibilité**. |
| F15 | Automatiser au maximum les **publicités ciblées sur des sites partenaires**. |
| F16 | Seul l'admin crée les **catégories** ; il peut supprimer des articles ou des vendeurs qui ne respectent pas la charte. |

## Exigences non fonctionnelles

- **Évolutivité** : ajouter vite de nouvelles fonctionnalités (enchères, événements avec vente en streaming direct, bot avant-vente, analyse des ventes pour la direction…), pour « réagir à l'évolution du marché ».
- **Sécurité de premier plan**, car l'application gère des transactions financières.
- Les nouvelles fonctionnalités proposées sont acceptées si elles restent liées au domaine métier.

## Conséquences pour nos choix (à garder en tête)

- Transactions par carte → données de paiement **jamais stockées chez nous** (prestataire de paiement conforme PCI-DSS), RGPD pour les données personnelles.
- Événements métier (article publié, prix modifié…) consommés par plusieurs composants (notifications, fraude, recommandations, publicité) → une **architecture orientée événements avec un broker de messages** est cohérente.
- Évolutivité et ajout rapide de fonctionnalités → découpage en **services** déployés sur un **orchestrateur**.
- Petite équipe qui grandit → outillage simple, automatisation forte, montée en compétences à prévoir.
