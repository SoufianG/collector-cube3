# Architecture interne de Kubernetes, appliquée à Collector (P3)

Schéma : [tableau blanc](https://claude.ai/artifact/VuFZc8JV3pgtM4RthWHYDw) · export
`schemas/export/P3-kubernetes.png`. Cluster correspondant : `k8s/` (Minikube, Kubernetes 1.37, contrat C3).

Kubernetes est un système **déclaratif** : on décrit l'état voulu (« 2 Pods Annonces, cette image »),
l'API l'enregistre, et des boucles de contrôle font converger l'état réel vers l'état voulu, en
permanence. Tout ce qui suit découle de ce principe.

## 1. Le plan de contrôle (control plane)

| Composant | Rôle | Dans Collector |
|---|---|---|
| kube-apiserver | **Seule porte d'entrée** du cluster : authentifie, vérifie les droits (RBAC), valide les objets, applique les contrôles d'admission, puis enregistre dans etcd. Tous les autres composants passent par lui | Refuse un Pod non conforme à Pod Security « restricted » dans `collector-dev` et `collector-security` |
| etcd | Base clé-valeur répartie qui stocke **l'état voulu et l'état observé** de tout le cluster. Seul l'apiserver lui parle | Contient le Deployment `annonces` (2 réplicas), ses Pods, Services, Ingress, Secrets |
| kube-scheduler | Surveille les Pods **sans nœud** et choisit pour chacun le nœud qui convient (ressources demandées, contraintes, répartition) | Place les Pods Annonces selon leurs `requests` (50m de CPU, 64 Mio) |
| kube-controller-manager | Exécute les **boucles de contrôle** : Deployment → ReplicaSet → Pods, nœuds, endpoints des Services… Chacune compare l'état voulu et l'état observé, et corrige l'écart | Recrée un Pod Annonces supprimé (auto-réparation) |
| cloud-controller-manager | Fait le lien avec l'hébergeur cloud : équilibreurs de charge, disques, nœuds. **Absent sur Minikube** ; fourni par l'hébergeur sur un Kubernetes managé | En production : crée l'équilibreur de charge public devant l'Ingress |

## 2. Les nœuds de travail

| Composant | Rôle |
|---|---|
| kubelet | Agent de chaque nœud : surveille l'apiserver, voit les Pods affectés à son nœud, demande leur démarrage au moteur de conteneurs, exécute les **sondes** (`readiness`, `liveness`) et remonte l'état |
| Moteur de conteneurs | Télécharge les images et lance les conteneurs ; ici **containerd 2.3** (interface CRI) |
| kube-proxy | Traduit chaque **Service** en règles réseau sur le nœud : une adresse stable qui répartit vers les Pods prêts |
| Pods | Plus petite unité déployée : un ou plusieurs conteneurs qui partagent le réseau. Dans Collector : `annonces` (×2), `keycloak`, contrôleur Ingress, CoreDNS |

Sur Minikube, **un seul nœud** porte à la fois le plan de contrôle et les Pods. Le schéma sépare les rôles
pour les expliquer, et montre deux nœuds de travail pour rendre visible la répartition des réplicas.

## 3. Ce qui se passe quand on fait `kubectl apply`

Exemple : `kubectl apply -k k8s/overlays/dev` crée le Deployment `annonces` (2 réplicas).

1. **kubectl → kube-apiserver** : le manifeste est envoyé. L'apiserver authentifie l'appelant, vérifie
   ses droits (RBAC), valide l'objet et passe les contrôles d'admission (Pod Security).
2. **kube-apiserver → etcd** : le Deployment est enregistré. C'est **l'état voulu** ; rien ne tourne encore.
3. **kube-controller-manager** : le contrôleur de Deployment voit le nouvel objet et crée un ReplicaSet ;
   le contrôleur de ReplicaSet constate 0 Pod pour 2 voulus et crée 2 Pods, encore sans nœud.
4. **kube-scheduler** : il voit 2 Pods sans nœud, choisit un nœud pour chacun et l'écrit dans le Pod.
5. **kubelet** : sur chaque nœud choisi, le kubelet voit « son » Pod.
6. **Moteur de conteneurs** : le kubelet lui fait télécharger l'image et démarrer le conteneur, puis lance
   la sonde `readiness` sur `/health`. Quand elle répond, le Pod est déclaré **prêt** et kube-proxy
   l'ajoute derrière le Service `annonces`.

Aucun composant n'en appelle un autre directement : chacun **surveille l'apiserver** et agit sur ce qu'il
voit. C'est pour cela que le système se répare tout seul : il suffit qu'un écart apparaisse.

## 4. Le trajet d'une requête d'acheteur

1. Le navigateur appelle `annonces.collector.local` ; le **contrôleur Ingress** (un Pod NGINX) reçoit la
   requête et la route selon le nom d'hôte vers le **Service** `annonces`.
2. Le Service (règles de kube-proxy) la répartit entre les Pods `annonces` **prêts**.
3. Pour vérifier le jeton, le Pod lit les clés publiques de Keycloak sous le nom de l'émetteur,
   `auth.collector.local`. Dans le cluster, ce nom pointe vers un Service à IP fixe devant Keycloak
   (`hostAliases`, voir `k8s/README.md`) ; les autres noms internes (`keycloak.collector-security`) sont
   résolus par **CoreDNS**.

## 5. Les objets Kubernetes utilisés par Collector

| Objet | Rôle | Fichier |
|---|---|---|
| Namespace | Cloisonne les équipes et les droits ; porte le niveau Pod Security | `k8s/base/namespaces.yaml` |
| Deployment → ReplicaSet → Pod | Nombre de réplicas, mises à jour progressives, retour arrière | `k8s/base/annonces.yaml`, Keycloak de P4 |
| Service | Adresse stable et répartition vers les Pods prêts | idem, `k8s/overlays/dev/auth-interne.yaml` |
| Ingress | Routage HTTP par nom d'hôte depuis l'extérieur | `annonces.collector.local`, `auth.collector.local` |
| ConfigMap, Secret | Configuration (realm Keycloak) et secrets (mots de passe), hors de l'image et hors de Git | Kustomize de P4, Secret créé depuis `.env` |

## 6. Disponibilité et montée en charge

| Mécanisme | Ce qui se passe | Démontré |
|---|---|---|
| Auto-réparation | Un Pod disparaît → le ReplicaSet compte 1 sur 2 → il en recrée un (étapes 3 à 6) | `demo.sh heal` : retour à l'état voulu en 5 à 6 s |
| Mise à l'échelle manuelle | `kubectl scale` change le nombre voulu dans etcd ; les contrôleurs font le reste | `demo.sh scale 3` : 3 Pods prêts en 2 s |
| Mise à l'échelle automatique | Le HPA ajuste le nombre de réplicas selon le CPU mesuré | prévu pour l'oral individuel (metrics-server) |
| Mise à jour progressive | Le Deployment remplace les Pods un par un ; `kubectl rollout undo` revient en arrière | |
| Sondes | `readiness` retire un Pod du trafic tant qu'il n'est pas prêt ; `liveness` le redémarre s'il est bloqué | sondes sur `/health` |

## 7. De Minikube à la production

| | Minikube (démo) | Kubernetes managé (production de Collector) |
|---|---|---|
| Plan de contrôle | Sur le seul nœud, à notre charge | Opéré par l'hébergeur, hautement disponible |
| etcd | 1 instance | 3 instances (le quorum survit à la perte d'une) |
| Nœuds de travail | 1 | Plusieurs, répartis sur des zones ; ajoutés automatiquement selon la charge |
| Exposition | Ingress joint par l'IP de Minikube | Équilibreur de charge du cloud (cloud-controller-manager) et TLS |

Les manifestes de `k8s/` restent les mêmes : seul l'overlay change.

## 8. Questions probables du jury

- **Si etcd est perdu ?** Le cluster perd son état : plus aucune modification possible. D'où 3 instances
  en production et des sauvegardes régulières d'etcd.
- **Si l'apiserver tombe ?** Les Pods déjà lancés continuent de tourner, mais plus rien ne change :
  ni déploiement, ni réparation, ni mise à l'échelle.
- **Qui choisit le nœud d'un Pod ?** Le kube-scheduler, d'après les `requests` et les contraintes.
- **Différence entre `readiness` et `liveness` ?** `readiness` décide si le Pod reçoit du trafic ;
  `liveness` décide s'il faut le redémarrer.
- **Pourquoi deux réplicas d'Annonces voient-ils des catalogues différents ?** Le service de démo garde
  ses données en mémoire : un service répliqué doit être sans état et confier ses données à sa base (D-005).

## 9. À l'oral (6:00 → 7:00)

Une minute : le principe déclaratif en une phrase, les 6 étapes de `kubectl apply` sur le schéma, puis
l'annonce de la démo (« on va le voir se réparer tout seul »).
