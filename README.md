# Collector.shop — Projet collaboratif CESI Cube 3 (groupe B)

Bloc **« Superviser et assurer le développement des applications logicielles »**.

**Groupe B :** Ethan Stevenin · Soufian Garaoui · Aurore Bertrand · Clément Netange

**Soutenance de groupe :** 20 min de présentation (dont ~10 min de démos) + 15 min de questions, support de type PPT.
Démos obligatoires : **2 solutions CI/CD** et **2 technologies** pour réaliser l'application.

## Répartition

| Partie | Responsable | Contenu | Points de la grille |
|---|---|---|---|
| P1 — Processus et qualité | Soufian Garaoui | Attributs qualité, cycle DevSecOps, métiers, organisation et retour d'expérience, assemblage du support | 1 + 2 + 1 + 1 + 1 |
| P2 — CI/CD et tests | Ethan Stevenin | Démo comparative de 2 outils CI/CD, types de tests dans le pipeline | 3 + 2 |
| P3 — Architecture et orchestration | Clément Netange | Architecture physique, schéma interne Kubernetes, démo comparative Kubernetes vs Docker Swarm, cluster local des démos | 2 + 2 |
| P4 — Sécurité | Aurore Bertrand | Démo comparative de 2 serveurs d'autorisation, politique de sécurité | 3 + 2 |

Les fiches détaillées sont dans [`parties/`](parties/).

## Démarrage (chaque membre)

```bash
git clone <url-du-depot>
cd collector-cube3
git checkout -b pX/mon-sujet   # X = numéro de ta partie
claude                          # Claude Code lit CLAUDE.md automatiquement
```

Premier message conseillé à ton agent :

> Je suis responsable de la partie PX. Lis CLAUDE.md puis parties/PX-*.md et dis-moi par quoi on commence.

## Plan du dépôt

```
CLAUDE.md               Règles communes aux 4 agents Claude Code
docs/
  00-contexte.md        Cas Collector.shop (source de vérité métier)
  01-consignes-grille.md Consignes et barème résumés
  DECISIONS.md          Journal des décisions (ADR courts)
  INTERFACES.md         Contrats entre les parties
  CONVENTIONS.md        Noms des composants, schémas, Git
  PLANNING.md           J1 → J6, avancement de chaque partie
  livrables/            Contenus rédigés de chaque partie
parties/                Fiche de mission de P1, P2, P3, P4
schemas/sources|export  Schémas éditables et exports
presentation/           Plan minuté, slides par partie, script de démo
app/                    Service de démo « Annonces » (P2)
demos/cicd/             Démo comparative CI/CD (P2)
demos/securite/         Démo comparative d'authentification (P4)
demos/orchestration/    Démo comparative Kubernetes vs Swarm (P3)
k8s/                    Cluster local et manifestes (P3)
```

## Règles d'or

1. Le socle (`DECISIONS.md`, `INTERFACES.md`, `CONVENTIONS.md`) se **fige à quatre** au lancement, puis ne change que par PR validée par tous.
2. Chacun ne touche que les dossiers de sa partie.
3. Pas de secret dans Git.
4. Chaque démo a un plan B (vidéo enregistrée ou captures).
