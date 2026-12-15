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
- **Statut :** PROPOSÉE
- **Proposition :** **GitHub Actions** vs **GitLab CI**.
- **Raison :** même logique (pipeline déclaratif en YAML), donc comparaison directe sur le même service ; le dépôt est sur GitHub, et GitLab.com peut le mettre en miroir. Alternative possible : Jenkins vs GitHub Actions (comparaison « auto-hébergé vs SaaS » plus contrastée, mais plus long à monter).
- **À trancher par :** P2, au lancement.

## D-003 — Les 2 solutions techniques comparées
- **Statut :** PROPOSÉE
- **Proposition :** serveurs d'autorisation **Keycloak** (auto-hébergé, open source) vs **Auth0** (SaaS).
- **Raison :** la sécurité est l'exigence n° 1 du contexte ; la comparaison auto-hébergé / SaaS est riche (coûts, souveraineté, RGPD, exploitation) ; et c'est directement réutilisable pour le PoC individuel (authentification et autorisation demandées).
- **À trancher par :** P4, au lancement.

## D-004 — Orchestrateur pour les démos
- **Statut :** PROPOSÉE
- **Proposition :** **Kubernetes** en local avec **Minikube** (ou Kind si les machines sont limitées). Ce n'est pas une comparaison notée, juste la plateforme commune.
- **Raison :** le schéma de l'environnement managé porte sur Kubernetes ; l'oral individuel exige un orchestrateur.
- **À trancher par :** P3, au lancement.

## D-005 — Style d'architecture cible
- **Statut :** PROPOSÉE
- **Proposition :** services découpés par domaine métier, API Gateway, **broker de messages** pour les événements métier (article publié, prix modifié, commande payée…), une base de données par service, stockage objet pour les photos, prestataire de paiement externe.
- **Raison :** évolutivité exigée, événements consommés par plusieurs composants (notifications, fraude, recommandations, publicité), sécurité des paiements déléguée.
- **À trancher par :** P3 avec tout le groupe, au lancement.

## D-006 — Attributs qualité retenus
- **Statut :** PROPOSÉE
- **Proposition :** Sécurité · Fiabilité/Disponibilité · Maintenabilité/Évolutivité · Performance (efficacité) · Utilisabilité (accessibilité et internationalisation). Classification ISO 25010.
- **À trancher par :** P1 avec tout le groupe, au lancement.

## D-007 — Outils collaboratifs du groupe
- **Statut :** PROPOSÉE
- **Proposition :** GitHub (dépôt, PR, Issues, Projects), Claude Code (1 agent par membre, cadré par `CLAUDE.md`), Teams ou Discord pour la communication, draw.io pour les schémas, PowerPoint pour le support final.
- **À trancher par :** tous.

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
