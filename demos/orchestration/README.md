# Démo orchestration — Kubernetes (Minikube) vs Docker Swarm

Propriétaire : **P3**. Décision : `docs/DECISIONS.md` D-004.

## Prérequis
## Mise en place — Kubernetes (manifestes dans `k8s/`)
## Mise en place — Docker Swarm (`docker swarm init` + `docker stack deploy -c stack.yml collector`)
## Script de démo (≈ 2 min 30)
1. Déployer le service Annonces sur les deux
2. Passer à 3 réplicas sur les deux
3. Tuer un conteneur : observer l'auto-réparation
4. Montrer ce que Swarm n'a pas nativement (HPA, Ingress, écosystème)
## Plan B
