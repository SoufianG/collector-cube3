# Planning — 5 jours de travail + 1 jour de soutenance

> Chaque agent met à jour la ligne de sa partie à la fin d'une session (✅ fait · 🟡 en cours · ⬜ à faire · 🔴 bloqué).

## J1 — Lancement (à 4)

**Réunion de cadrage, 1 h, tous ensemble :**
- [x] Attribuer P1, P2, P3 et P4 (compléter le tableau du `README.md`)
- [x] Valider ou modifier D-002 à D-007 dans `DECISIONS.md` → statut ACTÉE
- [ ] Valider la liste des composants dans `CONVENTIONS.md`
- [ ] Valider les contrats de `INTERFACES.md`
- [x] Inviter tout le monde sur le dépôt
- [ ] Créer les Issues de départ

Ensuite, travail en parallèle (chacun avec son agent).

## J2 — Processus, métiers, schéma logique
## J3 — Choix des 2 CI/CD et des 2 technos, début des démos
## J4 — Suite des démos
## J5 — Finalisation des démos et des schémas, ébauche de la sécurité
- **Midi : chaque partie livre ses slides et schémas à P1** (C5)
- Après-midi : assemblage de la démo enchaînée, **répétition chronométrée n° 1**, enregistrement des vidéos de secours

## J6 — Soutenance
- Répétition n° 2 le matin, vérification du matériel (cluster démarré, onglets ouverts, comptes connectés)
- 20 min de présentation + 15 min de questions

## Avancement

| Partie | J1 | J2 | J3 | J4 | J5 | Notes |
|---|---|---|---|---|---|---|
| P1 Processus et qualité (Soufian) | 🟡 | ⬜ | ⬜ | ⬜ | ⬜ | |
| P2 CI/CD et tests (Ethan) | ✅ | 🟡 | ⬜ | ⬜ | ⬜ | PR `p2/service-annonces` : service aligné sur C2 (claim unique, iss exact, RS256), pipelines avec tous les contrôles de P4 § 5 (secrets, SBOM, CVE haute, signature cosign, Keycloak réel, DAST ZAP, conformité des manifestes). Miroir GitLab en place (15/12, Soufian) : pipeline GitLab vert, 11 jobs, 71 tests, 7 min 15, captures dans `demos/cicd/captures/`. Mesures des deux outils reportées dans `P2-comparaison-cicd.md` ; `demo.sh` de P4 aligné (PR #7) ; correctif de `publish-image` côté GitHub (PR `p2/fix-publish-digest`). Reste : vidéo de secours, captures GitHub, pipeline rouge de démo |
| P3 Architecture et orchestration (Clément) | ✅ | 🟡 | ⬜ | ⬜ | ⬜ | Composants et D-008, schéma d'architecture physique, schéma interne Kubernetes faits. Cluster Minikube opérationnel (`k8s/README.md`) : Annonces + Keycloak, scénario 200/401/403/201 OK dans le cluster. Démo Kubernetes vs Swarm prête et mesurée (`demos/orchestration`), comparaison rédigée. Textes P3 et slides livrés (`docs/livrables/P3-*`, `presentation/slides/P3.md`). Reste : vidéo de secours, test du cluster par un autre membre |
| P4 Sécurité (Aurore) | ✅ | 🟡 | ⬜ | ⬜ | ⬜ | Keycloak local testé (scénario 200/401/403/201 OK), politique, comparaison, schémas et slides rédigés. Auth0 configuré (tenant EU) et testé : mêmes résultats que Keycloak. Reste : test sur le cluster de P3, vidéo de secours |

## Dépendances à surveiller

| Qui attend | Quoi | De qui | Contournement en attendant |
|---|---|---|---|
| Tous | Liste des composants | P3 (cadrage J1) | Figée au cadrage |
| P2, P4 | Attributs qualité | P1 (cadrage J1) | Figés au cadrage |
| P1 | Étapes du pipeline et contrôles de sécurité | P2, P4 | Squelette avec les étapes de C4 |
| Démo enchaînée | Cluster opérationnel | P3 | Chaque démo tourne aussi en local (Docker) |
| Démo enchaînée | Pipeline qui déploie | P2 | Étape `deploy-dev` simulée |
