# Démo orchestration — Kubernetes (Minikube) vs Docker Swarm

Propriétaire : **P3**. Décision : `docs/DECISIONS.md` D-004. Comparaison rédigée :
`docs/livrables/P3-comparaison-orchestrateurs.md`.

Le **même Service Annonces** (image publiée par le pipeline de P2) est déployé sur les deux orchestrateurs,
puis on fait **les mêmes gestes** des deux côtés avec `demo.sh`, qui chronomètre chaque retour à l'état voulu.

| | Kubernetes | Docker Swarm |
|---|---|---|
| Description | `k8s/base/annonces.yaml` + `k8s/overlays/dev` | `stack.yml` (format Compose) |
| Déployer | `kubectl apply -k k8s/overlays/dev` | `docker stack deploy -c stack.yml collector` |
| Mettre à l'échelle | `kubectl scale deploy/annonces --replicas=3` | `docker service scale collector_annonces=3` |
| Accès | Ingress `annonces.collector.local` | port publié `8090` (maillage de routage) |

## Prérequis

- Le cluster Minikube de `k8s/README.md`, démarré et déployé.
- Docker avec le mode Swarm (`demo.sh up` lance `docker swarm init` s'il n'est pas actif).
- `bc` et `column` (paquets `bc` et `bsdextrautils` sous Ubuntu).
- Si votre `kubectl` a moins de 1.36 : `export KUBECTL="minikube kubectl --"`.

## Mise en place

```bash
demos/orchestration/demo.sh up       # apply -k côté Kubernetes, swarm init + stack deploy côté Swarm
demos/orchestration/demo.sh status   # 2/2 de chaque côté
curl -s http://annonces.collector.local/health   # Kubernetes, par l'Ingress
curl -s http://localhost:8090/health             # Swarm, par le port publié
```

## Script de démo (≈ 2 min 30)

Avant de passer : `demo.sh up` déjà fait, 2 réplicas de chaque côté, terminal en grande police,
`k8s/base/annonces.yaml` et `stack.yml` ouverts côte à côte.

| Temps | Action | Ce que l'on dit |
|---|---|---|
| 0:00 | Les deux fichiers côte à côte | « Même image, même nombre de réplicas, mêmes limites. Swarm décrit le service en Compose, plus court ; Kubernetes sépare Deployment, Service et Ingress. Deux différences : la sonde de santé (Kubernetes fait un `httpGet` de l'extérieur, Swarm doit exécuter une commande dans le conteneur, ici `node`, car l'image distroless n'a pas de shell) et la sécurité (Swarm ignore `no-new-privileges`). » |
| 0:30 | `demo.sh scale 3` | « Une commande de chaque côté. Kubernetes est à 3 en 2 s, Swarm en 4 s. » |
| 1:00 | `demo.sh heal` | « On tue un conteneur de chaque côté. Les deux le recréent seuls : c'est la boucle de réconciliation. Kubernetes revient en 2 à 6 s, selon le moment où passe sa sonde (toutes les 5 s) ; Swarm en 10 s : 5 s de délai de redémarrage par défaut, puis sa première vérification de santé. » |
| 1:40 | `kubectl get ingress -A` puis `kubectl get ns --show-labels` | « Ce que Swarm n'a pas nativement : un routage par nom d'hôte (Ingress) et ses certificats (cert-manager), la mise à l'échelle automatique (HPA), le cloisonnement réseau (NetworkPolicies), l'admission de sécurité (Pod Security restricted ici), et tout l'écosystème d'opérateurs. » |
| 2:10 | Slide de verdict | « Swarm est plus simple et quasi gratuit en mémoire ; Kubernetes coûte environ 650 Mio de plus mais apporte ce dont Collector a besoin pour évoluer et se sécuriser. On retient Kubernetes, avec une formation de l'équipe. » |
| 2:30 | Fin, transition vers la démo CI/CD (P2) | |

Après la démo : `demo.sh down` (retire la stack Swarm, Kubernetes revient à 2 réplicas).
Pour quitter le mode Swarm : `docker swarm leave --force`.

## Plan B

- Les sorties réelles des commandes sont dans `captures/mesures-15-12.txt` : les montrer si le cluster
  ne répond pas.
- Si seul Swarm pose problème : faire les gestes côté Kubernetes et lire les mesures Swarm dans les captures.
- Vidéo de secours : à enregistrer avec `demo.sh scale 3` puis `demo.sh heal` (≈ 1 min).
