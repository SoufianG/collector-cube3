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

## D-004 — Orchestrateur pour les démos
- **Statut :** ACTÉE (15/12, cadrage)
- **Décision :** **Kubernetes** en local avec **Minikube**. Ce n'est pas une comparaison notée, juste la plateforme commune.
- **Raison :** le schéma de l'environnement managé porte sur Kubernetes ; l'oral individuel exige un orchestrateur.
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
