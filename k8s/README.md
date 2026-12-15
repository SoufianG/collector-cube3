# Cluster local

Propriétaire : **P3**. Contrat : `docs/INTERFACES.md` § C3. Décision : D-004 (Minikube).

Ce dossier monte le cluster de démo de zéro : Service Annonces (P2) et Keycloak (P4) sur Minikube,
derrière l'Ingress NGINX, dans des namespaces en Pod Security « restricted ».

```
k8s/
  base/                 namespaces + Service Annonces (Deployment 2 réplicas, Service, Ingress)
  overlays/dev/         assemble base + Keycloak de P4 ; image du pipeline ; résolution de auth.collector.local
```

## Prérequis (Docker, minikube, kubectl)

| Outil | Version testée | Remarque |
|---|---|---|
| Docker | 29.10 | moteur des conteneurs du nœud Minikube |
| minikube | v1.39.0 | Kubernetes **1.37.0** |
| kubectl | **1.36 ou plus** | sinon utiliser `minikube kubectl --` à la place de `kubectl` (télécharge la bonne version) |
| bash, curl, jq | | pour `demos/securite/demo.sh` |

Mémoire : prévoir **3 Go** libres pour le nœud (Keycloak en prend à lui seul 512 Mo à 1 Go).

## Démarrer le cluster de zéro

```bash
minikube start --driver=docker --memory=3072 --cpus=2 --addons=ingress
```

Environ 3 min la première fois (téléchargement de l'image du nœud), 30 s ensuite.

## Déployer Collector (Kustomize)

Depuis la racine du dépôt :

```bash
# 1. Mots de passe de Keycloak (jamais dans Git) : copier l'exemple et remplacer chaque change-me
#    (12 caractères minimum, 1 majuscule, 1 chiffre).
cp demos/securite/keycloak/.env.example demos/securite/keycloak/.env

# 2. Tout le cluster d'un coup : namespaces, Annonces, Keycloak, Ingress
kubectl apply -k k8s/overlays/dev

# 3. Le Secret de Keycloak, créé à part depuis .env
kubectl -n collector-security create secret generic keycloak-secrets \
  --from-env-file=demos/securite/keycloak/.env

# 4. Attendre que tout soit prêt (Keycloak : 1 à 2 min)
kubectl -n collector-dev rollout status deploy/annonces
kubectl -n collector-security rollout status deploy/keycloak
```

L'image d'Annonces est celle que le pipeline de P2 publie sur `main`
(`ghcr.io/soufiang/collector-annonces:latest`, construite, scannée et signée) : rien à construire en local.

### Pourquoi `auth.collector.local` est épinglé dans les Pods

Les jetons de Keycloak portent `iss = http://auth.collector.local/realms/collector`. Le Service Annonces
refuse tout jeton dont l'émetteur diffère (C2) et lit les clés publiques à cette même adresse. Or, dans un
Pod, `auth.collector.local` n'existe pas : sans rien faire, tous les jetons seraient refusés (401).

`overlays/dev` règle ce point de façon déclarative :
- `auth-interne.yaml` : un Service vers Keycloak à **IP fixe** (`10.96.0.80`, dans la plage statique de
  Kubernetes, jamais attribuée automatiquement) ;
- `annonces-auth.yaml` : un `hostAliases` qui fait pointer `auth.collector.local` vers cette IP dans les Pods
  d'Annonces.

Depuis le poste, ce même nom passe par l'Ingress (section suivante) : le navigateur, le script de démo et
le service voient donc le même émetteur.

## Accès depuis le poste

Ajouter une ligne au fichier hosts (une seule fois ; l'IP est donnée par `minikube ip`, en général `192.168.49.2`) :

```bash
echo "$(minikube ip) annonces.collector.local auth.collector.local" | sudo tee -a /etc/hosts
```

Windows : même ligne dans `C:\Windows\System32\drivers\etc\hosts` (éditeur lancé en administrateur).

| Adresse | Quoi |
|---|---|
| http://annonces.collector.local/api/annonces | catalogue public (F5) |
| http://auth.collector.local/admin/ | console Keycloak (compte `KC_BOOTSTRAP_ADMIN_*` de `.env`) |

## Vérifier

```bash
kubectl get pods -A -l app.kubernetes.io/part-of=collector  # 2 Pods annonces + 1 keycloak, Running
curl -s http://annonces.collector.local/health              # {"status":"ok"}

# Scénario de sécurité de P4 contre le cluster : attendu 200 / 401 / 403 / 201
KC_URL=http://auth.collector.local ANNONCES_URL=http://annonces.collector.local \
  demos/securite/demo.sh scenario keycloak
```

Sans le fichier hosts (plan B) : passer par des redirections de ports.

```bash
kubectl -n collector-security port-forward svc/keycloak 18081:80 &
kubectl -n collector-dev port-forward svc/annonces 18080:80 &
KC_URL=http://localhost:18081 ANNONCES_URL=http://localhost:18080 demos/securite/demo.sh scenario keycloak
```

Résultat obtenu le 15/12 (Minikube 1.39.0, Kubernetes 1.37.0) : 200, 401 « jeton Bearer manquant »,
403 « rôle vendeur requis », 201 ; `iss` du jeton = `http://auth.collector.local/realms/collector`.

## Limite connue, assumée : 2 réplicas, 2 catalogues

Le Service Annonces de démo garde ses annonces **en mémoire** (`app/annonces/src/store.js`). Chaque Pod a
donc son propre catalogue, et le Service `annonces` envoie chaque requête à l'un ou l'autre :

```bash
for i in 1 2 3 4 5 6; do curl -s http://annonces.collector.local/api/annonces | jq length; done
# exemple obtenu le 15/12 après une publication de bob : 3 5 3 3 3 3
```

C'est l'occasion de montrer la règle : **un service répliqué doit être sans état**. Kubernetes peut
multiplier, déplacer ou recréer un Pod à tout moment (mise à l'échelle, auto-réparation, mise à jour
progressive) ; tout ce qu'il garde en mémoire est alors perdu ou incohérent. Dans l'architecture cible,
chaque service physique confie ses données à **sa propre base** (D-005, D-008) et ses Pods restent
interchangeables. On garde volontairement 2 réplicas en démo : la répartition de charge et
l'auto-réparation sans coupure restent visibles, et l'écart sert d'argument.

À dire si le jury remarque une annonce qui « disparaît » : « c'est attendu sur ce prototype en mémoire ;
c'est exactement pourquoi le Service Annonces réel a sa base de données, et pourquoi on ne met jamais
d'état dans un Pod ».

## Tout arrêter et nettoyer

```bash
minikube stop      # arrête le nœud, garde l'état (redémarrage en 30 s avec minikube start)
minikube delete    # supprime tout le cluster
```

Retirer ensuite la ligne `collector.local` du fichier hosts si le cluster ne sert plus.
