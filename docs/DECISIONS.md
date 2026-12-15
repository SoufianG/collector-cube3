# Journal des décisions

> Une décision = une entrée courte. Statuts : **PROPOSÉE** (à valider au lancement), **ACTÉE**, **REMPLACÉE**.
> Une décision ACTÉE ne se modifie pas : on en crée une nouvelle qui la remplace.
> Toute modification de ce fichier passe par une PR validée par les 4 membres.

---

## D-001 — Découpage du travail en 4 parties
- **Statut :** ACTÉE
- **Décision :** P1 Processus et qualité · P2 CI/CD et tests · P3 Architecture et orchestration · P4 Sécurité.
- **Raison :** charge équilibrée d'après la grille (environ 4 à 5 points chacun) ; chacun présente une démo ou un schéma, ce qui sert la note individuelle.

## D-002 — Les 2 solutions CI/CD comparées
- **Statut :** ACTÉE (15/12, cadrage)
- **Décision :** **GitHub Actions** vs **GitLab CI**.
- **Raison :** même logique (pipeline déclaratif en YAML), donc comparaison directe sur le même service ; le dépôt est sur GitHub, et GitLab.com peut le mettre en miroir.
- **Alternatives écartées :** Jenkins vs GitHub Actions (contraste auto-hébergé / SaaS plus fort, mais trop long à monter en 5 jours).
- **Responsable :** P2 (Ethan).

## D-003 — Les 2 solutions techniques comparées
- **Statut :** ACTÉE (15/12, cadrage)
- **Décision :** serveurs d'autorisation **Keycloak** (auto-hébergé, open source) vs **Auth0** (SaaS).
- **Raison :** la sécurité est l'exigence n° 1 du contexte ; la comparaison auto-hébergé / SaaS est riche (coûts, souveraineté, RGPD, exploitation) ; et c'est directement réutilisable pour le PoC individuel (authentification et autorisation demandées).
- **Alternatives écartées :** RabbitMQ vs Kafka, Minikube vs Kind, Spring Boot vs Quarkus.
- **Responsable :** P4 (Aurore).

## D-004 — Orchestrateur : comparaison Kubernetes vs Docker Swarm
- **Statut :** ACTÉE (15/12, cadrage), modifiée le même jour
- **Décision :** comparer **Kubernetes** (en local avec **Minikube**) et **Docker Swarm** (mode Swarm de Docker Engine), en déployant le même service Annonces sur les deux. Kubernetes reste la plateforme commune des démos.
- **Raison :** le choix de l'orchestrateur est structurant pour la disponibilité et la montée en charge. Pour une petite équipe comme celle de Collector, Swarm est une vraie alternative : intégré à Docker, proche de Compose, simple à exploiter. Kubernetes apporte l'écosystème dont Collector a besoin pour évoluer (HPA, Ingress, cert-manager, opérateurs, service mesh). Le schéma de l'environnement managé porte sur Kubernetes.
- **Points à mettre en avant :** Swarm est en maintenance côté Docker (support long terme assuré par Mirantis jusqu'à 2030) ; Kubernetes demande plus de compétences (formation à prévoir) ; ressources machine nécessaires.
- **Place dans la grille :** comparaison complémentaire. Le critère « 2 solutions techniques » (3 pts) est déjà couvert par D-003 ; celle-ci justifie le choix de l'orchestrateur et prépare le critère « environnement managé ».
- **Responsable :** P3 (Clément).

## D-005 — Style d'architecture cible
- **Statut :** ACTÉE (15/12, cadrage)
- **Décision :** services découpés par domaine métier, API Gateway, **broker de messages** pour les événements métier (article publié, prix modifié, commande payée…), une base de données par service, stockage objet pour les photos, prestataire de paiement externe.
- **Raison :** évolutivité exigée, événements consommés par plusieurs composants (notifications, fraude, recommandations, publicité), sécurité des paiements déléguée.
- **Responsable :** P3 (Clément), validé par tout le groupe. Liste des composants : `docs/CONVENTIONS.md` § 1.

## D-006 — Attributs qualité retenus
- **Statut :** ACTÉE (15/12, cadrage)
- **Décision :** 5 attributs : Sécurité · Fiabilité/Disponibilité · Maintenabilité/Évolutivité · Performance (efficacité) · Utilisabilité (accessibilité et internationalisation). Classification ISO 25010.
- **Responsable :** P1 (Soufian), validé par tout le groupe.

## D-007 — Outils collaboratifs du groupe
- **Statut :** ACTÉE (15/12, cadrage)
- **Décision :**
  - **GitHub** : dépôt, PR, Issues ;
  - **Discord** : communication du groupe ;
  - **Claude Code** : 1 agent par membre, cadré par `CLAUDE.md` ;
  - **Artefacts Claude** pour les **schémas** et le **support de présentation** (type Slides), exportés en PNG/SVG et en PPTX/PDF dans le dépôt.
- **Raison :** tout le groupe travaille déjà avec Claude ; les artefacts sont partageables par lien, modifiables par chacun et exportables.
- **Responsable :** tous.

## D-008 — Regroupement des composants logiques en services physiques
- **Statut :** PROPOSÉE (PR `p3/composants`, à valider par les 4 membres)
- **Décision :** les composants métier logiques de `docs/CONVENTIONS.md` § 1.1 sont regroupés en **8 services physiques** (§ 1.2), chacun avec sa propre base de données : Service Annonces (Annonces + Catalogue), Service Confiance (Contrôle des annonces + Détection de fraude), Service Comptes (Profils + Avis), Service Ciblage (Recommandations + Publicité), Service Commandes, Service Paiement, Service Messagerie, Service Notifications. Les composants d'un même service restent des modules séparés dans le code. La même PR ajoute le composant **Profils**, sépare l'**Application back-office** de l'Application web, étend le **Contrôle des annonces** aux coordonnées personnelles (F8) et fixe la liste des **événements métier** (§ 1.3).
- **Raison :**
  - la grille note explicitement le « regroupement des composants métiers logiques au sein de services physiques » ;
  - une équipe de 3 à 4 développeurs (contexte Collector) ne peut pas exploiter 12 services : chaque service ajoute un déploiement, une base, une supervision et une surface d'attaque ;
  - les regroupements suivent les données et les événements partagés ; les isolements sont justifiés (Paiement : périmètre PCI-DSS minimal ; Messagerie : charge temps réel ; Notifications : pics d'envoi) ;
  - lisibilité : un composant par boîte donnait 23 boîtes sur le schéma d'architecture physique, sans compter les bases de données, au-delà des 20 fixées par `CONVENTIONS.md` § 2.
- **Alternatives écartées :** un service par composant (12 services, coût d'exploitation trop élevé pour l'équipe) ; un monolithe unique (contredit D-005 et l'exigence d'évolutivité).
- **Impacts sur les autres parties :** P1, cartographie des compétences et métiers inchangée ; P2, aucun (le Service Annonces du contrat C1 garde son nom) ; P3, schéma d'architecture physique construit sur ces 8 services ; P4, la politique de sécurité peut s'appuyer sur l'isolement du Service Paiement (PCI-DSS) et de l'Application back-office (MFA), et sur les événements de la Détection de fraude.
- **Responsable :** P3 (Clément).

## D-009 — Service Annonces : Node.js + Fastify
- **Statut :** PROPOSÉE (15/12, P2) — à valider par le groupe dans la PR
- **Décision :** le Service Annonces (contrat C1) est écrit en **Node.js 24 (LTS) avec Fastify** ; vérification des jetons OIDC avec la bibliothèque `jose` ; tests avec le lanceur intégré `node:test` ; image **distroless** non root (UID 65532).
- **Raison :** service léger et rapide à tester ; image petite, ce qui raccourcit `build`, `scan-image` et les déploiements de P3 ; validation des entrées par schéma JSON intégrée à Fastify ; `jose` découvre les clés publiques (JWKS) à partir de `OIDC_ISSUER_URL` seul, ce qui permet de passer de Keycloak à Auth0 sans toucher au code (C2). Image distroless : ni shell ni gestionnaire de paquets, donc moins de CVE et de surface d'attaque.
- **Alternatives écartées :** Spring Boot (image et temps de build plus lourds), Python/FastAPI (équivalent, l'équipe a choisi Node.js).
- **Impacts sur les autres parties :**
  - P3 : l'image écoute sur `8080`, `GET /health` pour les sondes ; elle tourne en non root (UID 65532), compatible `runAsNonRoot` et `readOnlyRootFilesystem`.
  - P4 : le service applique les vérifications de C2 dans l'ordre (RS256 seul, `iss` égal à `OIDC_ISSUER_URL`, `aud` = `collector-api`, `exp`, rôle dans le seul claim `https://collector.shop/roles`). Le corps du `POST` utilise des identifiants anglais (`title`, `price`…, voir C1) : le scénario de `demos/securite/demo.sh` doit envoyer `{"title":…,"price":…}`.
  - Tous : outils des étapes du pipeline, alignés sur les contrôles de `P4-politique-securite.md` § 5 : ESLint (`lint`) ; `node:test` (`test-unit`) ; Semgrep, npm audit, Gitleaks (`sast`) ; SBOM CycloneDX (`build`) ; Trivy + signature cosign keyless (`scan-image`) ; Keycloak réel + jetons piégés + OWASP ZAP (`test-integration`) ; vérification de la signature, kubeconform + Trivy config, Kind (`deploy-dev`).
- **Responsable :** P2 (Ethan).

---

## Modèle

```
## D-0XX — Titre
- **Statut :** PROPOSÉE | ACTÉE | REMPLACÉE par D-0YY
- **Décision :**
- **Raison :**
- **Alternatives écartées :**
- **Impacts sur les autres parties :**
```
