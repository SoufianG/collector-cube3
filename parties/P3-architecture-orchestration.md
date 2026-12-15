# P3 — Architecture physique et orchestration

**Responsable :** Clément Netange · **Points visés :** 4/20 (architecture physique 2 · environnement managé 2) + comparaison Kubernetes vs Swarm (D-004), qui renforce le choix de l'orchestrateur
**Rôle transversal :** fournit la plateforme (cluster) sur laquelle tournent les démos.

## Livrables

| # | Livrable | Fichier |
|---|---|---|
| 1 | Liste des composants à valider au cadrage J1 (départ : `docs/CONVENTIONS.md` § 1) | PR sur `CONVENTIONS.md` |
| 2 | **Schéma de l'architecture physique** : composants, regroupement en services, interactions synchrones et asynchrones, bases de données, bus d'événements, systèmes externes. **Aucune technologie** sur ce schéma. | `schemas/sources/P3-architecture-physique` (artefact Claude, voir `schemas/README.md`) |
| 3 | Texte : **responsabilité de chaque composant** + justification du découpage par les exigences | `docs/livrables/P3-architecture.md` |
| 4 | Schéma de l'**architecture interne de Kubernetes** : control plane (kube-apiserver, etcd, kube-scheduler, kube-controller-manager, cloud-controller-manager), worker nodes (kubelet, kube-proxy, container runtime), plus Pods, Services, Ingress, namespaces, appliqués à Collector | `schemas/sources/P3-kubernetes` (artefact Claude, voir `schemas/README.md`) + `docs/livrables/P3-kubernetes.md` |
| 5 | **Cluster local** reproductible (Minikube), namespaces, Ingress, manifestes du service Annonces et de Keycloak (contrat C3) | `k8s/` + `k8s/README.md` |
| 6 | **Comparaison Kubernetes vs Docker Swarm** : même service Annonces déployé sur les deux (manifestes Kubernetes vs `docker stack deploy` avec un fichier Compose). Critères : installation et courbe d'apprentissage, déploiement, mise à l'échelle (manuelle vs HPA), auto-réparation, mises à jour progressives et retour arrière, réseau et Ingress, gestion des secrets, écosystème, pérennité (Swarm en maintenance côté Docker, support Mirantis jusqu'à 2030), adéquation à Collector | `docs/livrables/P3-comparaison-orchestrateurs.md` + `demos/orchestration/` |
| 7 | **Script de démo** minuté (environ 3 min) + plan B : déployer, mettre à l'échelle et tuer un conteneur sur chacun des deux, comparer les commandes et le comportement | `demos/orchestration/README.md` |
| 8 | Slides | `presentation/slides/P3.md` |

## Points d'attention (grille)

- Architecture physique : « regroupement des composants métiers logiques au sein de services physiques, interaction entre les composants et systèmes de BDD et/ou de messagerie ». Il faut voir les BDD et le bus d'événements.
- Le schéma de l'architecture physique **n'intègre pas les technologies** (ni framework, ni SGBD, ni protocole) : c'est explicitement demandé.
- Environnement managé : « l'explication du schéma permet de comprendre le fonctionnement ». Prépare le récit : que se passe-t-il quand on fait `kubectl apply` ?
- Schémas faits maison.

## Dépendances

- **Reçoit :** les manifestes Keycloak de P4 ; l'image du service de P2 (C1).
- **Fournit :** la liste des composants (cadrage, bloquante pour tous) ; le cluster (C3) à P2 et P4.
- **Démarrage sans attendre :** le schéma Kubernetes, le cluster et le Swarm ne dépendent de personne ; déployer `nginx` sur les deux en attendant l'image Annonces.

## Checklist

- [ ] Composants validés au cadrage (D-005 → ACTÉE)
- [ ] Schéma de l'architecture physique
- [ ] Texte des responsabilités
- [ ] Schéma Kubernetes + explication
- [ ] Cluster reproductible (`k8s/README.md` testé par un autre membre)
- [ ] Service Annonces et Keycloak déployés
- [ ] Même service déployé sur Docker Swarm (`docker stack deploy`)
- [ ] Comparaison rédigée
- [ ] Script de démo + vidéo de secours
- [ ] Slides livrées à P1 (J5 midi)

## Pour ton oral individuel

Le cluster et les manifestes sont l'« environnement managé » exigé ; ajoute HPA et tests de charge pour démontrer la montée en charge et la disponibilité.
