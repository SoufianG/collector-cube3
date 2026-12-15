# Comparaison des orchestrateurs : Kubernetes vs Docker Swarm (P3, D-004)

## 1. La question

Collector doit déployer ses 8 services physiques (D-008) avec de la **disponibilité** et de la **montée en
charge**, pour une petite équipe qui grandit. Faut-il un orchestrateur simple, intégré à Docker
(**Docker Swarm**), ou la plateforme standard du marché (**Kubernetes**) ?

## 2. Protocole d'expérimentation

| Élément | Valeur |
|---|---|
| Poste | portable Ubuntu 24.04, 16 cœurs, 15 Go de RAM, Docker 29.10 |
| Kubernetes | Minikube v1.39.0, Kubernetes 1.37.0, pilote docker, 2 CPU, 3 Go, addon Ingress NGINX |
| Swarm | mode Swarm de Docker 29.10, 1 nœud gestionnaire |
| Application | **même image** des deux côtés : `ghcr.io/soufiang/collector-annonces:latest`, publiée par le pipeline de P2 |
| Description | `k8s/base` + `k8s/overlays/dev` (Kustomize) contre `demos/orchestration/stack.yml` (Compose) |
| Gestes | déployer, passer de 2 à 3 réplicas, tuer un conteneur ; durées mesurées par `demos/orchestration/demo.sh` |

Reproduire : `k8s/README.md` (cluster), puis `demos/orchestration/demo.sh up | scale 3 | heal | down`.
Sorties brutes : `demos/orchestration/captures/mesures-15-12.txt`.

## 3. Résultats mesurés

| Mesure | Kubernetes | Swarm |
|---|---|---|
| Passer de 2 à 3 réplicas prêts | **2,0 s** | 3,7 s |
| Retour au nombre voulu après la perte d'un conteneur | **1,7 à 6,1 s** (3 essais) | 9,9 à 10,0 s (3 essais) |
| Mémoire de l'orchestrateur (hors application) | ~665 Mio (control plane + DNS 479, Ingress 186) | **~0** (intégré au démon Docker) |
| Mémoire d'un conteneur Annonces | ~32 Mio | ~24 Mio |
| Lignes utiles de description du service | 88 (Deployment, Service, Ingress) | **31** (un fichier Compose) |

Les deux se réparent seuls. Kubernetes déclare le nouveau Pod prêt à sa première sonde `readiness` réussie,
qui passe toutes les 5 s : d'où une durée entre 2 et 6 s selon le moment où elle tombe. Swarm attend son
délai de redémarrage par défaut (5 s), puis la première vérification de santé (5 s) : d'où 10 s, très
régulier (réglable avec `restart_policy.delay`).

## 4. Comparaison critère par critère

| Critère | Kubernetes | Docker Swarm |
|---|---|---|
| Installation, courbe d'apprentissage | Plus d'objets à comprendre (Pod, Deployment, Service, Ingress, namespace…) ; formation nécessaire | Quelques commandes Docker et le format Compose déjà connu de l'équipe |
| Déploiement | Déclaratif, Kustomize ou Helm pour gérer les environnements | Déclaratif (`stack.yml`), pas d'outil natif de gestion des environnements |
| Mise à l'échelle | Manuelle (`kubectl scale`) **et automatique** (HPA sur CPU ou métriques) | **Manuelle uniquement** ; l'automatique demande un outil externe |
| Auto-réparation | Oui, sondes `liveness` et `readiness` distinctes, appelées de l'extérieur (`httpGet`) | Oui, une seule sonde exécutée **dans** le conteneur : avec une image distroless (sans shell), il a fallu passer par `node` |
| Mises à jour et retour arrière | Progressives (`RollingUpdate`), `kubectl rollout undo`, historique des révisions | Progressives (`update_config`), retour arrière automatique en cas d'échec (`failure_action: rollback`) |
| Réseau, exposition | Ingress par nom d'hôte et chemin, TLS automatisé (cert-manager), **NetworkPolicies** | Port publié sur tous les nœuds (maillage de routage) ; routage par nom et TLS via un proxy à ajouter ; pas de cloisonnement fin |
| Sécurité des conteneurs | Pod Security « restricted » appliqué à l'admission (testé : namespaces `collector-dev` et `collector-security`), RBAC fin | `user`, `read_only`, `cap_drop` ; **`no-new-privileges` ignoré** par `docker stack deploy` (constaté) ; pas de contrôle à l'admission |
| Secrets | Objets `Secret` (chiffrement au repos à activer), montés en fichier ou variable | Secrets Swarm chiffrés dans le journal Raft, montés en fichier |
| Écosystème | Standard du marché : opérateurs (bases, brokers), service mesh, observabilité, offres managées chez tous les clouds | Réduit, peu d'outils récents |
| Pérennité | Projet CNCF très actif, version 1.37 | Selon D-004 : en maintenance côté Docker, support long terme assuré par Mirantis jusqu'en 2030 |
| Coût en ressources | ~665 Mio pour un nœud de démo | Quasi nul |

## 5. Forces, faiblesses et limites

**Docker Swarm**
- Forces : simplicité, aucun composant à exploiter, fichier Compose réutilisé, très léger.
- Faiblesses : pas de mise à l'échelle automatique, pas d'Ingress ni de cloisonnement réseau, sécurité
  à l'admission absente, une option de sécurité ignorée sans erreur bloquante.
- Limites : écosystème qui se réduit ; chaque besoin de Collector (TLS, autoscaling, broker managé)
  demanderait un outil de plus à intégrer soi-même.

**Kubernetes**
- Forces : auto-réparation plus rapide, HPA, Ingress et TLS automatisé, NetworkPolicies, Pod Security,
  RBAC, opérateurs ; mêmes manifestes de Minikube jusqu'à un Kubernetes managé.
- Faiblesses : courbe d'apprentissage, plus d'objets à décrire, ~665 Mio de control plane sur un poste.
- Limites : en production, il faut un cluster managé (ou une équipe pour l'exploiter) ; sur Minikube,
  un seul nœud : la répartition entre nœuds ne se voit pas.

## 6. Difficultés rencontrées

- **Émetteur des jetons** : dans un Pod, `auth.collector.local` n'existe pas ; résolu par un Service à IP
  fixe et un `hostAliases` (`k8s/README.md`).
- **Versions** : `kubectl` 1.33 trop ancien pour Kubernetes 1.37 ; utilisation de `minikube kubectl --`.
- **Sonde Swarm** : image distroless sans shell ni curl ; sonde écrite avec le `node` de l'image.
- **État en mémoire** : le Service Annonces de démo garde ses annonces en mémoire, donc 2 réplicas
  ont 2 catalogues ; c'est identique sur les deux orchestrateurs et rappelle qu'un service répliqué doit
  être sans état (sa base à part, D-005).

## 7. Verdict pour Collector

**Kubernetes**, avec une action de formation pour l'équipe. Collector manipule des paiements (sécurité de
premier plan), doit absorber des pics (nouvel article, événements de collectionneurs) et ajouter vite des
fonctionnalités. Kubernetes répond nativement à ces trois besoins (Pod Security, NetworkPolicies, HPA,
opérateurs), là où Swarm demanderait d'assembler et d'exploiter des outils tiers. Son surcoût en mémoire
et en apprentissage est réel mais ponctuel ; en production, un Kubernetes managé retire l'exploitation du
control plane à la petite équipe de Collector.

Swarm reste un bon choix pour un service isolé ou un environnement de test simple, si l'équipe n'a pas
besoin de mise à l'échelle automatique ni de cloisonnement réseau.
