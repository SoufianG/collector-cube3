#!/usr/bin/env bash
# Démo P3 — mêmes gestes sur Kubernetes (Minikube) et sur Docker Swarm, avec le Service Annonces.
#
#   ./demo.sh up          déploie sur les deux (le cluster Minikube doit tourner, voir k8s/README.md)
#   ./demo.sh status      réplicas prêts de chaque côté
#   ./demo.sh scale N     passe à N réplicas sur les deux
#   ./demo.sh heal        tue un conteneur de chaque côté et chronomètre le retour au nombre voulu
#   ./demo.sh down        retire la stack Swarm et revient à 2 réplicas sur Kubernetes
#
# KUBECTL : commande kubectl (défaut « kubectl » ; « minikube kubectl -- » si votre kubectl a moins de 1.36).
set -euo pipefail
export LC_NUMERIC=C

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
read -r -a K <<<"${KUBECTL:-kubectl}"
NS=collector-dev
STACK=collector
SVC=${STACK}_annonces

bold() { printf '\n\033[1m%s\033[0m\n' "$*"; }
k() { "${K[@]}" "$@"; }

k8s_ready() { k -n "$NS" get deploy annonces -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo 0; }
swarm_ready() { docker service ls --filter "name=$SVC" --format '{{.Replicas}}' | cut -d/ -f1; }

wait_ready() { # côté nombre_voulu → secondes écoulées
  local side=$1 want=$2 t0 n
  t0=$(date +%s.%N)
  while :; do
    if [ "$side" = k8s ]; then n=$(k8s_ready); else n=$(swarm_ready); fi
    [ "${n:-0}" -ge "$want" ] && break
    sleep 0.2
  done
  printf '%.1f' "$(echo "$(date +%s.%N) - $t0" | bc)"
}

status() {
  bold "Kubernetes : $(k8s_ready)/$(k -n "$NS" get deploy annonces -o jsonpath='{.spec.replicas}') prêts"
  k -n "$NS" get pods -l app.kubernetes.io/name=annonces -o wide | awk '{print $1, $2, $3, $5}' | column -t
  bold "Swarm : $(docker service ls --filter "name=$SVC" --format '{{.Replicas}}') prêts"
  docker service ps "$SVC" --filter desired-state=running --format '{{.Name}}\t{{.CurrentState}}' | column -t -s $'\t'
}

case "${1:-}" in
  up)
    bold "Kubernetes : kubectl apply -k k8s/overlays/dev"
    k apply -k "$ROOT/k8s/overlays/dev" | grep -E 'annonces' || true
    [ "$(docker info --format '{{.Swarm.LocalNodeState}}')" = active ] ||
      { bold "Swarm : docker swarm init"; docker swarm init --advertise-addr 127.0.0.1 --default-addr-pool 10.200.0.0/16 >/dev/null; }
    bold "Swarm : docker stack deploy -c demos/orchestration/stack.yml $STACK"
    docker stack deploy --detach=true -c "$ROOT/demos/orchestration/stack.yml" "$STACK"
    echo "Kubernetes prêt en $(wait_ready k8s 2) s · Swarm prêt en $(wait_ready swarm 2) s"
    status ;;
  status) status ;;
  scale)
    n="${2:?nombre de réplicas}"
    bold "Kubernetes : kubectl scale deploy/annonces --replicas=$n"
    k -n "$NS" scale deploy/annonces --replicas="$n" >/dev/null
    bold "Swarm : docker service scale $SVC=$n"
    docker service scale --detach=true "$SVC=$n" >/dev/null
    echo "Kubernetes à $n en $(wait_ready k8s "$n") s · Swarm à $n en $(wait_ready swarm "$n") s"
    status ;;
  heal)
    want_k=$(k -n "$NS" get deploy annonces -o jsonpath='{.spec.replicas}')
    want_s=$(docker service inspect "$SVC" --format '{{.Spec.Mode.Replicated.Replicas}}')
    pod=$(k -n "$NS" get pods -l app.kubernetes.io/name=annonces -o name | head -1)
    bold "Kubernetes : on supprime $pod"
    k -n "$NS" delete "$pod" --wait=false >/dev/null
    sleep 0.5
    echo "Kubernetes revenu à $want_k prêts en $(wait_ready k8s "$want_k") s"
    ctr=$(docker ps -q --filter "label=com.docker.swarm.service.name=$SVC" | head -1)
    bold "Swarm : on tue le conteneur $ctr"
    docker kill "$ctr" >/dev/null
    sleep 0.5
    echo "Swarm revenu à $want_s prêts en $(wait_ready swarm "$want_s") s"
    status ;;
  down)
    docker stack rm "$STACK" >/dev/null && echo "Stack Swarm retirée (docker swarm leave --force pour quitter le mode Swarm)"
    k -n "$NS" scale deploy/annonces --replicas=2 >/dev/null && echo "Kubernetes revenu à 2 réplicas" ;;
  *) sed -n '2,10p' "$0"; exit 1 ;;
esac
