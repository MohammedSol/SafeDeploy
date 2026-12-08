# SafeDeploy — SalesPredict

[![Intégration continue](https://github.com/MohammedSol/SafeDeploy/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/MohammedSol/SafeDeploy/actions/workflows/ci.yml) · [Version v1.0](https://github.com/MohammedSol/SafeDeploy/tree/v1.0)

Projet académique réalisé à l’EMSI dans le cadre du module « Développement et déploiement d’applications intelligentes ».

SafeDeploy estime le chiffre d’affaires du mois suivant à partir des ventes passées. Cette estimation peut aider une équipe commerciale à préparer son budget et à comparer ses objectifs aux tendances observées. L’application permet d’explorer les ventes, de produire et retrouver des prévisions, de comparer les modèles et de surveiller les services. Le parcours MLOps couvre la préparation des données, l’évaluation chronologique, le versionnement, le chargement du modèle par l’API et la supervision de l’inférence.

## Table des matières

- [Installation et premier démarrage](#installation-et-premier-démarrage)
- [Architecture](#architecture)
- [Données](#données)
- [Entraînement et évaluation](#entraînement-et-évaluation)
- [Registre et réentraînement](#registre-et-réentraînement)
- [Inférence](#inférence)
- [Services Docker](#services-docker)
- [Base PostgreSQL](#base-postgresql)
- [API REST](#api-rest)
- [Interface web](#interface-web)
- [Supervision](#supervision)
- [Intégration continue](#intégration-continue)
- [Technologies](#technologies)
- [Structure du dépôt](#structure-du-dépôt)
- [Limites et perspectives](#limites-et-perspectives)
- [Équipe et contributions](#équipe-et-contributions)

## Installation et premier démarrage

### 1. Préparer la machine

Installez Git, Docker avec le plugin Compose et Python 3.11 pour convertir le fichier Excel. Sous Windows, démarrez Docker Desktop en mode conteneurs Linux avec WSL 2. Docker Desktop demande au moins 8 Go de RAM système sous Windows. Prévoyez plusieurs Go de disque pour les images, le cache et les volumes. La pile fonctionne sur CPU. Node.js et PostgreSQL sont fournis par les conteneurs. [Prérequis Docker Desktop pour Windows](https://docs.docker.com/desktop/setup/install/windows-install/)

```powershell
git --version
docker version
docker compose version
python --version
```

### 2. Cloner et configurer

```powershell
git clone https://github.com/MohammedSol/SafeDeploy.git
Set-Location SafeDeploy
Copy-Item .env.example .env
notepad .env
```

Sous Linux ou macOS, utilisez `cd SafeDeploy`, `cp .env.example .env` et votre éditeur. Le dépôt GitHub doit être accessible depuis votre compte.

| Variable dans `.env` | Configuration pour ce guide |
|---|---|
| `POSTGRES_DB`, `POSTGRES_USER` | Requises. Conservez `safedeploy` et `safeuser` ou choisissez vos valeurs à la première initialisation. |
| `POSTGRES_PASSWORD` | Requise. Remplacez la valeur d’exemple par un mot de passe dédié. |
| `GRAFANA_ADMIN_USER`, `GRAFANA_ADMIN_PASSWORD` | Compte administrateur initial. Remplacez le mot de passe d’exemple par un autre mot de passe dédié. |
| `POSTGRES_PORT` | Fixez `5433` pour suivre ce guide. Le fichier d’exemple et Compose utilisent `5432` par défaut. |
| `BACKEND_PORT`, `FRONTEND_PORT`, `MLFLOW_PORT`, `PROMETHEUS_PORT`, `GRAFANA_PORT` | Conservez respectivement `8000`, `3000`, `5000`, `9090`, `3001` ou choisissez des ports libres. |
| `NEXT_PUBLIC_API_URL` | Conservez `http://localhost:8000` ou indiquez l’URL publique de FastAPI. Elle est intégrée au frontend lors de la construction. |
| `CORS_ALLOWED_ORIGINS` | Facultative. Compose autorise par défaut `http://localhost:<FRONTEND_PORT>`. Pour plusieurs origines, indiquez les URL explicites, séparées par des virgules. |
| `MLFLOW_BACKEND_STORE_URI`, `MLFLOW_ARTIFACTS_DESTINATION` | Conservez `sqlite:////mlflow/mlflow.db` et `/mlflow/artifacts` pour utiliser le volume MLflow. |

Compose injecte `MLFLOW_TRACKING_URI=http://mlflow:5000`, `INTERNAL_API_URL=http://backend:8000` et `GRAFANA_URL=http://localhost:3001/d/safedeploy` directement. Si vous exécutez Next.js sur l’hôte, copiez [`frontend/.env.example`](./frontend/.env.example) vers `frontend/.env.local` et ajustez les trois URL au besoin. Gardez les fichiers d’environnement réels hors de Git. Les identifiants initiaux de PostgreSQL et Grafana s’appliquent à leurs volumes neufs.

### 3. Obtenir le classeur et préparer le CSV

Demandez à l’équipe le canal d’accès autorisé à l’exemplaire de référence et placez le fichier dans `backend/data/sample_-_superstore.xls`. Tableau Public répertorie des éditions Superstore. Le lien vers une copie publique possédant l’empreinte ci-dessous reste à confirmer. Si vous disposez déjà du CSV dérivé de référence par un canal autorisé, placez-le dans `backend/data/sales.csv` puis contrôlez ses dates et son en-tête. [Jeux d’exemple Tableau Public](https://public.tableau.com/app/learn/sample-data) · [Conditions d’utilisation de Tableau](https://www.tableau.com/tos)

```powershell
(Get-FileHash -Algorithm SHA256 backend/data/sample_-_superstore.xls).Hash.ToLowerInvariant()
```

Empreinte attendue `5045ed4fec49cae2cc0dfc5ab0d204ba09efa767fe00c996822499e8cc42fbbd`. Une autre empreinte indique un autre fichier, susceptible de produire une période ou des résultats différents.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install pandas==2.2.3 xlrd==2.0.2
.\.venv\Scripts\python.exe scripts/prepare_sales.py backend/data/sample_-_superstore.xls
$sales = Import-Csv backend/data/sales.csv
$sales.Count
$sales | Select-Object -First 1
$sales | Select-Object -Last 1
```

Sous Linux ou macOS, utilisez les commandes suivantes.

```bash
sha256sum backend/data/sample_-_superstore.xls  # Linux
# Sur macOS : shasum -a 256 backend/data/sample_-_superstore.xls
python3.11 -m venv .venv
.venv/bin/python -m pip install pandas==2.2.3 xlrd==2.0.2
.venv/bin/python scripts/prepare_sales.py backend/data/sample_-_superstore.xls
```

Le CSV de référence contient l’en-tête `month,revenue`, puis 48 lignes de `2023-01-01` à `2026-12-01`.

### 4. Construire et démarrer

Depuis la racine, sous PowerShell, Linux ou macOS, exécutez les commandes suivantes.

```text
docker compose config --quiet
docker compose build
docker compose up -d --wait --wait-timeout 600
docker compose ps -a
```

Les scripts `.\scripts\dev.ps1 up` et `make up` exécutent les étapes de construction et de démarrage. Sur un volume neuf, PostgreSQL crée les tables et importe le CSV. MLflow initialise son stockage SQLite. Une fois MLflow sain, le bootstrap entraîne les modèles si le registre est vierge puis vérifie le modèle publié. FastAPI attend PostgreSQL, MLflow et la réussite du bootstrap. Next.js attend FastAPI. Le premier démarrage peut prendre plusieurs minutes.

Vérifiez que les six services permanents sont `healthy` et que `bootstrap` est en `Exited (0)`. Le service `trainer` est lancé à la demande. Consultez les [adresses des services](#services-docker) puis contrôlez l’API et les données.

```powershell
Invoke-RestMethod 'http://localhost:8000/health'
(Invoke-RestMethod 'http://localhost:8000/api/sales').data.Count
```

L’API doit répondre `ok`, avec la base `connected` et le modèle `loaded`. Le second appel doit renvoyer 48 pour le CSV de référence.

### 5. Générer une prévision puis arrêter la pile

Ouvrez [Prévisions IA](http://localhost:3000/predict) et lancez une prévision. La page affiche le mois cible, le montant estimé, la version et l’historique. Avec le CSV de référence, le premier mois prévisible est janvier 2027. Vous pouvez aussi appeler l’API. Chaque POST réussi ajoute une ligne à l’historique.

```powershell
Invoke-RestMethod -Method Post -Uri 'http://localhost:8000/api/predictions' -ContentType 'application/json' -Body '{}'
(Invoke-RestMethod 'http://localhost:8000/api/predictions/history').data | Select-Object -First 1
```

Le test de fumée `.\scripts\dev.ps1 smoke` ou `make smoke` utilise Bash et Python. Il vérifie l’API et l’accueil, puis crée et relit une prédiction.

| Commande | Effet |
|---|---|
| `docker compose stop` | Arrête les conteneurs et conserve conteneurs, réseau et volumes. |
| `docker compose down` | Supprime les conteneurs du projet et son réseau. Les volumes nommés sont conservés. |
| `docker compose up -d --wait --wait-timeout 600` | Redémarre ou recrée la pile avec les volumes conservés. Si les images locales sont absentes, exécutez d’abord `docker compose build`. |
| `docker compose down -v` | Supprime aussi les volumes nommés. Cette opération destructive efface notamment les ventes importées, les prévisions, le registre MLflow et les données de supervision. |

### Dépannage

| Symptôme | Vérification |
|---|---|
| Port occupé | Identifiez les conteneurs actifs avec `docker ps`. Si le port FastAPI change, actualisez `NEXT_PUBLIC_API_URL` et lancez `docker compose build frontend` avant de redémarrer la pile. Compose fixe le lien Grafana de Next.js au port 3001. Si ce port change, ouvrez directement la nouvelle adresse. |
| Erreur CORS | Vérifiez l’origine exacte du frontend, schéma et port compris. `localhost` et `127.0.0.1` sont distincts. Ajustez `CORS_ALLOWED_ORIGINS` et lancez `docker compose up -d --wait --wait-timeout 600`. |
| CSV absent ou invalide | Contrôlez le chemin, l’en-tête et la continuité mensuelle. Le montage exige un fichier présent. L’import SQL automatique intervient sur un volume neuf. Régénérer le CSV laisse les ventes déjà importées en l’état. |
| Service indisponible | Consultez `docker compose ps -a` et `docker compose logs --tail 100 postgres mlflow bootstrap backend frontend prometheus grafana`. Vérifiez PostgreSQL et MLflow, puis le code de sortie du bootstrap. Un registre existant sans version de production valide nécessite de vérifier l’alias et les artefacts. |


## Architecture

```mermaid
flowchart LR
    U["Utilisateur"] --> N["Navigateur"]
    subgraph P["Docker Compose · six services permanents"]
        F["Frontend · Next.js"]
        A["Backend · FastAPI"]
        D[("PostgreSQL · ventes et prévisions")]
        M["MLflow Tracking et Model Registry"]
        S["Prometheus"]
        G["Grafana"]
        F -->|"HTTP interne · API et métriques"| A
        A -->|"SQL sur TCP 5432 · lecture et écriture"| D
        A -->|"HTTP 5000 · alias, version et artefact"| M
        S -->|"HTTP 8000 · collecte de /metrics"| A
        G -->|"HTTP 9090 · requêtes PromQL"| S
    end
    subgraph J["Tâches ponctuelles Compose"]
        B["Bootstrap · vérification ou initialisation"]
        T["Trainer · entraînement à la demande"]
    end
    X["Classeur Excel"] --> W["Préparation sur l’hôte"]
    W --> C["CSV mensuel"]
    C -->|"Montage · import initial"| D
    C -->|"Montage en lecture seule"| B
    C -->|"Montage en lecture seule"| T
    B -->|"HTTP · vérification ou publication initiale"| M
    T -->|"HTTP · runs, artefacts, version et alias"| M
    B -.->|"Sortie avec code 0 exigée"| A
    N -->|"HTTP 3000 · interface"| F
    N -->|"HTTP 8000 · génération de prévision"| A
    N -->|"HTTP 3001 · tableau Grafana"| G
```

Le réseau bridge `safedeploy_net` permet les appels par nom de service. Le rendu serveur Next.js utilise `backend:8000`. Le bouton de prévision s’exécute dans le navigateur et utilise l’adresse publique de l’API. FastAPI et les tâches ML accèdent aux artefacts via HTTP auprès du serveur MLflow.

## Données

Le classeur de référence appartient à la famille **Sample Superstore**, utilisée comme exemple de données de vente dans l’écosystème Tableau. Sa provenance commerciale précise reste à établir. La feuille `Orders` comporte **10 194 lignes de données** hors en-tête. [Jeux d’exemple Tableau Public](https://public.tableau.com/app/learn/sample-data)

Le [script de préparation](./scripts/prepare_sales.py) lit `Order Date` et `Sales`, ramène chaque date au premier jour du mois et additionne les ventes par mois. Le CSV de référence contient **48 mois**, de janvier 2023 à décembre 2026. Après import SQL, le chiffre d’affaires cumulé documenté est de **2 326 534,39 USD**. Le classeur et le CSV dérivé sont exclus de Git car les droits de redistribution de cet exemplaire restent à confirmer. [Passation technique](./AVANCEMENT_SAFEDEPLOY.md)

## Entraînement et évaluation

```mermaid
flowchart TD
    E["Excel · feuille Orders"] --> P["Préparer les dates et sommer les ventes par mois"]
    P --> C["CSV · 48 mois consécutifs"]
    C --> F["Calculer lag_1, rolling_mean_3 et month · 45 mois exploitables"]
    F --> S["Séparation chronologique"]
    S --> A["33 premiers mois · apprentissage"]
    S --> B["12 derniers mois · test final"]
    A --> V["Trois algorithmes · validation temporelle en trois plis"]
    V --> M["Sélection selon la plus faible MAE moyenne de validation"]
    V --> R["Réajuster chaque modèle sur les 33 mois"]
    B --> Q["Évaluer chaque modèle · MAE, RMSE et R²"]
    R --> Q
    Q --> L["MLflow Tracking · trois runs et leurs artefacts"]
    L --> Z["Model Registry · nouvelle version de sales-model"]
    M -->|"Indique quel artefact enregistrer"| Z
    Z --> A1["Attribuer l’alias production"]
```

La cible `revenue` est le chiffre d’affaires du mois à prévoir. `lag_1` est le chiffre d’affaires du mois précédent, `rolling_mean_3` la moyenne des trois mois précédents et `month` le numéro du mois cible, de 1 à 12. Le calcul décale les ventes avant d’établir les moyennes et écarte les trois premiers mois faute d’historique suffisant.

- **Linear Regression** ajuste une combinaison linéaire des trois variables.
- **Random Forest** agrège les prédictions de plusieurs arbres entraînés avec une part d’aléa.
- **XGBoost** construit des arbres successifs pour corriger les erreurs de l’ensemble précédent.

Les 33 premiers mois exploitables alimentent `TimeSeriesSplit(n_splits=3)`. Chaque pli valide sur un bloc ultérieur avec une fenêtre d’apprentissage croissante. Les 12 derniers mois sont réservés au test final. Pour chaque mois évalué, les variables sont calculées à partir des ventes passées effectivement observées. Les scores mesurent donc une prévision à un pas avec historique connu.

La **MAE** est la moyenne des erreurs absolues. La **RMSE** est la racine de l’erreur quadratique moyenne et pénalise davantage les grands écarts. Elles s’expriment en USD. Le **R²** est sans unité. Sur un jeu d’évaluation donné, un R² négatif indique une erreur quadratique supérieure à celle d’une prédiction constante égale à la moyenne des valeurs observées de ce jeu.

| Modèle | MAE CV | RMSE CV | R² CV | MAE test | RMSE test | R² test |
|---|---:|---:|---:|---:|---:|---:|
| Linear Regression | 14 752,08 | 16 957,56 | −0,648 | **17 259,02** | **21 063,91** | **0,349** |
| Random Forest | **10 654,96** | **14 141,61** | −0,152 | 20 862,20 | 25 605,56 | 0,038 |
| XGBoost | 12 654,65 | 15 221,00 | **0,135** | 22 266,43 | 27 784,95 | −0,132 |

Les colonnes CV donnent les moyennes des trois plis. La recette de référence retient **Random Forest** pour sa plus faible MAE moyenne de validation croisée, le critère fixé dans le code. **Linear Regression** obtient les meilleurs résultats sur les trois métriques du test final. L’écart entre les classements et la faible profondeur de l’historique limitent la confiance dans les performances futures. [Passation technique](./AVANCEMENT_SAFEDEPLOY.md) · [Code d’entraînement](./backend/ml/train.py)

## Registre et réentraînement

**MLflow Tracking** organise les entraînements dans l’expérience `sales-forecast`. Une exécution complète crée un run par algorithme avec ses paramètres, ses métriques, son modèle sérialisé, sa signature et un exemple d’entrée. Le **Model Registry** enregistre l’artefact gagnant comme nouvelle version de `sales-model`. L’alias `production` pointe vers la version active. Les versions précédentes restent dans le registre.

Le [bootstrap](./scripts/bootstrap_model.py) vérifie que la version active est prête et chargeable, avec un run terminé et actif dans la bonne expérience. Il entraîne sur un registre strictement vierge et échoue si le registre est incohérent. Au démarrage, FastAPI résout l’alias et précharge la version. Pour chaque prédiction, il résout de nouveau l’alias et met en cache le modèle par numéro de version, avec une seule entrée. La jauge d’information sur le modèle décrit le chargement au démarrage du processus.

Pour entraîner et activer une version sur une pile démarrée, exécutez `.\scripts\dev.ps1 train` sous PowerShell ou `make train` sous Linux/macOS. Les deux scripts exécutent la séquence suivante et s’arrêtent si une étape échoue.

```text
docker compose run --rm trainer
docker compose restart backend
docker compose up -d --wait --wait-timeout 120 --no-deps backend
```

Le trainer lit le CSV monté, crée trois runs et déplace automatiquement l’alias vers la nouvelle version gagnante. Les scripts redémarrent ensuite FastAPI et attendent son état sain. Le réentraînement laisse les tables PostgreSQL en l’état. Si le redémarrage échoue après la publication, l’alias a déjà été déplacé. Contrôlez la version dans MLflow et via `GET /api/models/compare`. Lancez une seule opération de publication à la fois par registre.

## Inférence

```mermaid
sequenceDiagram
    actor U as Utilisateur
    participant N as Frontend Next.js dans le navigateur
    participant A as FastAPI
    participant D as PostgreSQL
    participant M as MLflow
    U->>N: Demander une prévision
    N->>A: POST /api/predictions
    A->>D: Lire les trois derniers mois de ventes
    D-->>A: Dates et chiffres d’affaires
    A->>A: Vérifier la continuité et construire les variables
    A->>M: Résoudre sales-model avec l’alias production
    M-->>A: Numéro de version
    opt Version absente du cache
        A->>M: Télécharger l’artefact de cette version
        M-->>A: Modèle pyfunc
    end
    A->>A: Calculer le chiffre d’affaires prédit
    A->>D: Insérer le mois, les entrées, le montant et la version
    D-->>A: Prévision enregistrée
    A->>A: Mettre à jour les métriques
    A-->>N: HTTP 200 et prévision JSON
    N-->>U: Afficher la prévision et actualiser l’historique
```

Le mois cible par défaut suit la dernière vente enregistrée. L’API exige trois mois historiques consécutifs, même si le client fournit les variables. Pour demander un autre numéro de mois, fournissez aussi `lag_1` et `rolling_mean_3`. L’API utilise l’année du mois cible par défaut et passe à l’année suivante si le numéro demandé est inférieur à celui du mois cible par défaut.

## Services Docker

| Service | Image | Accès hôte → port interne | Dépendance de démarrage |
|---|---|---|---|
| `frontend` | Image locale issue de `frontend/Dockerfile` | [Interface](http://localhost:3000) → 3000 | FastAPI sain |
| `backend` | `safedeploy-backend:local` | [FastAPI](http://localhost:8000) · [Swagger UI](http://localhost:8000/docs) → 8000 | PostgreSQL et MLflow sains, bootstrap réussi |
| `postgres` | `postgres:16.3-alpine` | `localhost:5433` avec ce guide → 5432 | CSV d’initialisation monté |
| `mlflow` | `ghcr.io/mlflow/mlflow:v2.19.0` | [Tracking et registre](http://localhost:5000) → 5000 | — |
| `prometheus` | `prom/prometheus:v3.5.5` | [Prometheus](http://localhost:9090) · [Cibles](http://localhost:9090/targets) → 9090 | — |
| `grafana` | `grafana/grafana:12.4.2` | [Tableau SafeDeploy](http://localhost:3001/d/safedeploy) → 3000 | Prometheus sain |
| `bootstrap` | Image locale du backend | Aucun port publié | MLflow sain, CSV monté |
| `trainer` | Image locale du backend | Aucun port publié | MLflow sain, CSV monté, profil `training` |

La racine de FastAPI renvoie 404. Utilisez Swagger UI ou `/health` pour vérifier l’API. Les ports de Next.js, FastAPI, Prometheus et Grafana sont publiés sur `127.0.0.1`. PostgreSQL et MLflow sont publiés sur toutes les interfaces par défaut. Utilisez cette pile sur un hôte de confiance. Les noms de conteneurs PostgreSQL et MLflow sont fixes, ce qui empêche d’isoler deux piles sur le même moteur par le seul nom du projet. [Configuration Compose](./docker-compose.yml)

| Volume logique | Montage | Données persistées |
|---|---|---|
| `postgres_data` | `/var/lib/postgresql/data` | Bases, tables, ventes et prévisions |
| `mlflow_data` | `/mlflow` | Base SQLite pour le suivi et le registre, artefacts des modèles |
| `prometheus_data` | `/prometheus` | Séries de métriques collectées |
| `grafana_data` | `/var/lib/grafana` | Comptes et autres données locales Grafana |

Compose préfixe les noms physiques par `safedeploy_` par défaut. Le CSV préparé localement, le SQL d’initialisation et les fichiers Grafana et Prometheus sont montés en lecture seule depuis le dossier du projet.

## Base PostgreSQL

Le [script d’initialisation](./infra/postgres/init.sql) crée deux tables dans le schéma `public` et importe les ventes. `predictions.target_month` peut désigner un mois futur. Les deux tables sont indépendantes au niveau des clés étrangères.

| Table | Colonne | Type et rôle |
|---|---|---|
| `sales_monthly` | `month` | `DATE`, clé primaire, premier jour du mois |
| `sales_monthly` | `revenue` | `NUMERIC(14,2)`, obligatoire, chiffre d’affaires USD |
| `predictions` | `id` | `SERIAL`, clé primaire |
| `predictions` | `created_at` | `TIMESTAMPTZ`, obligatoire, `NOW()` par défaut |
| `predictions` | `target_month` | `DATE`, obligatoire, premier jour du mois prédit |
| `predictions` | `input` | `JSONB`, nullable, variables d’inférence |
| `predictions` | `predicted_revenue` | `NUMERIC(14,2)`, obligatoire, résultat en USD |
| `predictions` | `model_name` | `VARCHAR(128)`, obligatoire, nom du modèle |
| `predictions` | `model_version` | `VARCHAR(64)`, nullable, version utilisée |

Dans pgAdmin sur l’hôte, connectez-vous à `localhost:5433` avec la base et les identifiants choisis dans `.env`. Exécutez ces requêtes dans l’outil de requête.

```sql
SELECT month, revenue
FROM public.sales_monthly
ORDER BY month DESC
LIMIT 12;

SELECT id, created_at, target_month, predicted_revenue,
       model_name, model_version, input AS input_features
FROM public.predictions
ORDER BY created_at DESC, id DESC
LIMIT 20;
```

## API REST

L’API locale répond sur `http://localhost:8000`. Swagger UI permet d’exécuter les appels depuis le navigateur. Le contrat OpenAPI est disponible sous `/openapi.json` et la documentation ReDoc sous `/redoc`. [Schémas de l’API](./backend/app/schemas/prediction.py)

| Méthode | Endpoint | Description | Exemple PowerShell |
|---|---|---|---|
| GET | `/health` | Vérifie PostgreSQL et la version active MLflow. Renvoie 503 si une dépendance est indisponible. | `irm http://localhost:8000/health` |
| GET | `/api/sales` | Ventes mensuelles par date croissante. | `irm http://localhost:8000/api/sales` |
| GET | `/api/sales/summary` | Total, dernier mois, chiffre d’affaires de ce mois et évolution en pourcentage, qui peut être `null`. | `irm http://localhost:8000/api/sales/summary` |
| POST | `/api/predictions` | Calcule et enregistre une prévision. Le corps est facultatif. | `irm http://localhost:8000/api/predictions -Method Post -ContentType 'application/json' -Body '{}'` |
| GET | `/api/predictions/history` | Historique persistant, des plus récentes aux plus anciennes. | `irm http://localhost:8000/api/predictions/history` |
| GET | `/api/models/compare` | Alias, version active et résultats MLflow. Retient le run terminé admissible le plus récent par algorithme, avec priorité au run de production. | `irm http://localhost:8000/api/models/compare` |
| GET | `/metrics` | Métriques au format texte Prometheus. | `(Invoke-WebRequest -UseBasicParsing http://localhost:8000/metrics).Content` |

Exemple de réponse de santé.

```json
{"status":"ok","database":"connected","model":"loaded"}
```

Exemple de corps de requête. Les montants doivent être positifs ou nuls et `month` doit être un entier de 1 à 12.

```json
{"lag_1":45000.0,"rolling_mean_3":52000.0,"month":1}
```

Exemple illustratif de réponse au POST. La version et le montant dépendent du registre et des entrées de l’installation.

```json
{
  "id": 1,
  "created_at": "2026-12-08T10:15:00Z",
  "target_month": "2027-01-01",
  "predicted_revenue": 21000.0,
  "model_name": "sales-model",
  "model_version": "1",
  "input_features": {"lag_1":45000.0,"rolling_mean_3":52000.0,"month":1}
}
```

L’historique renvoie ces mêmes objets sous la clé `data`. La comparaison renvoie `production_model` (l’alias), `production_version` et `runs`. L’API renvoie 422 si les entrées sont invalides ou l’historique insuffisant et 404 pour un résumé sans ventes ou une expérience de comparaison introuvable.

## Interface web

| Page | Route | Informations et actions |
|---|---|---|
| Tableau de bord | `/` | Indicateurs de chiffre d’affaires, évolution, série mensuelle et dernière prévision enregistrée |
| Analyse des ventes | `/sales` | Filtre par année, graphique et tableau des ventes mensuelles |
| Prévisions IA | `/predict` | Génération, montant estimé, mois cible, variables utilisées et historique |
| Registre des modèles | `/models` | Comparaison MAE, RMSE et R², validation et test, identification du modèle et de sa version active |
| Monitoring | `/monitoring` | Compteurs par version, dernière valeur du processus et accès à Grafana |
| État système | `/status` | Disponibilité de l’API et état de PostgreSQL et du chargement du modèle via `/health` |

## Supervision

FastAPI expose ses métriques HTTP et d’inférence sur `/metrics`. Prometheus collecte `backend:8000` et `prometheus:9090` toutes les dix secondes, avec un délai maximal de cinq secondes par collecte. Grafana interroge cette source pour afficher le tableau **SafeDeploy**. [Configuration Prometheus](./infra/prometheus/prometheus.yml) · [Tableau Grafana](./infra/grafana/dashboards/safedeploy.json)

| Panneau | Mesure |
|---|---|
| Requêtes par seconde | Débit HTTP moyen sur cinq minutes, hors `/metrics` |
| Latence p95 | 95e percentile estimé à partir de l’histogramme de durée sur cinq minutes, hors `/metrics` |
| Taux d’erreurs HTTP | Pourcentage de réponses 4xx et 5xx sur cinq minutes, hors `/metrics` |
| Prédictions par version | Augmentation du compteur des prévisions enregistrées sur cinq minutes, par version |
| Dernière valeur prédite | Dernier montant enregistré par le processus FastAPI, en USD |
| État des cibles | Indicateur `up` de FastAPI et de Prometheus |

Le compteur et l’histogramme de prédiction repartent de zéro au redémarrage de FastAPI. La jauge démarre à `NaN` et le panneau correspondant attend une première prédiction. Les séries déjà collectées restent dans le volume Prometheus. Les lignes de prévision restent dans PostgreSQL et alimentent l’historique de l’application.


## Intégration continue

Le workflow se déclenche sur les **pushs vers `main`**. Il automatise la validation du dépôt. Le déploiement de la pile reste manuel. [Workflow GitHub Actions](./.github/workflows/ci.yml)

```mermaid
flowchart LR
    P["Push sur main"] --> B["Job backend · Ubuntu"]
    P --> F["Job frontend · Ubuntu"]
    B --> D["CSV synthétique · 48 mois"]
    D --> C["Validation Compose et construction des images"]
    C --> M["PostgreSQL, MLflow et bootstrap sur le runner"]
    M --> T["pytest · API et variables ML"]
    F --> N["Node.js 26 · npm ci"]
    N --> L["ESLint"]
    L --> V["Vitest"]
    V --> A["Build Next.js"]
```

Le job backend valide Compose, construit les images et exécute les tests de variables et d’API avec une base et un registre initialisés sur le runner. En cas d’échec, il affiche l’état des services et les journaux d’initialisation. Le job frontend installe les dépendances du verrou npm, vérifie le code avec ESLint, exécute les tests Vitest et construit le frontend. Les résultats de la recette locale figurent dans la [passation technique](./AVANCEMENT_SAFEDEPLOY.md).

## Technologies

Versions déclarées dans les Dockerfiles, les dépendances Python, le verrou npm et le fichier Compose.

| Technologie | Version ou référence | Rôle |
|---|---|---|
| Python | 3.11 | Préparation, entraînement et API |
| pandas | 2.2.3 | Lecture et transformation des séries |
| scikit-learn | 1.5.2 | Régression linéaire, Random Forest et évaluation |
| XGBoost | 3.2.0 | Régression par gradient boosting |
| FastAPI | 0.165.0 | API REST et validation des entrées |
| PostgreSQL | 16.3, image Alpine | Ventes et prévisions persistantes |
| MLflow | 2.19.0 | Suivi des runs, registre et artefacts |
| Node.js | 26 | Exécution et construction du frontend |
| Next.js | 16.4.6 | Routage et rendu serveur |
| React | 19.3.1 | Composants de l’interface |
| TypeScript | 5.9.3 | Typage du frontend |
| Tailwind CSS | 4.3.5 | Styles du frontend |
| Recharts | 3.11.0 | Visualisation des ventes et des métriques de modèles |
| Docker Compose | Plugin `docker compose`, version non figée dans le dépôt | Orchestration, réseau et volumes |
| Prometheus | 3.5.5 | Collecte et stockage des séries de métriques |
| Grafana | 12.4.2 | Tableaux de supervision |
| GitHub Actions | `actions/checkout@v4` et `actions/setup-node@v4` | Intégration continue |

Documentation officielle.

- Conteneurs et CI · [Docker Compose](https://docs.docker.com/compose/) · [GitHub Actions](https://docs.github.com/actions)
- API, données et ML · [FastAPI](https://fastapi.tiangolo.com/fr/) · [PostgreSQL 16](https://www.postgresql.org/docs/16/) · [MLflow 2.19](https://mlflow.org/docs/2.19.0/) · [scikit-learn](https://scikit-learn.org/stable/) · [XGBoost](https://xgboost.readthedocs.io/)
- Interface et supervision · [Next.js](https://nextjs.org/docs) · [Prometheus](https://prometheus.io/docs/) · [Grafana](https://grafana.com/docs/grafana/latest/)

## Structure du dépôt

```text
SafeDeploy/
├── .github/workflows/ci.yml   # Tests et construction dans GitHub Actions
├── backend/
│   ├── app/                   # Routes, schémas, services et accès SQL
│   ├── data/                  # Emplacement local des fichiers de données
│   ├── ml/                    # Construction des variables et entraînement
│   ├── tests/                 # Tests de l’API et des variables
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/                   # Pages, composants, clients HTTP et tests
│   ├── .env.example           # Configuration d’exemple pour Next.js sur l’hôte
│   ├── Dockerfile
│   └── package-lock.json
├── infra/
│   ├── postgres/init.sql      # Création des tables et import initial
│   ├── prometheus/            # Configuration des cibles
│   └── grafana/               # Provisionnement et tableau de bord
├── scripts/                   # Conversion Excel, bootstrap, pilotage et test de fumée
├── .env.example               # Configuration d’exemple de la pile
├── docker-compose.yml
├── Makefile
├── AVANCEMENT_SAFEDEPLOY.md
├── SAFEDEPLOY_PLAN.md
└── README.md
```

## Limites et perspectives

La référence fournit quatre ans d’historique pour une seule série agrégée. Le modèle exploite uniquement les ventes passées et le numéro du mois. Il produit une estimation ponctuelle à un mois. Les erreurs de test restent significatives, notamment pour Random Forest, dont la MAE finale atteint 20 862,20 USD. L’observabilité actuelle suit la disponibilité, le trafic et les prédictions enregistrées.

Les évolutions envisagées comprennent l’ajout de données historiques et de variables explicatives telles que les promotions, puis la comparaison avec une référence saisonnière et des modèles spécialisés en séries temporelles. L’objectif serait de mesurer et d’améliorer les performances sur plusieurs périodes de test. Le suivi pourrait être étendu à la dérive des données et des performances, avec des alertes automatiques et un réentraînement assorti d’une validation avant promotion. L’authentification, la gestion des rôles et le déploiement cloud font également partie des perspectives.

## Équipe et contributions

## Équipe et contributions

| Membre | Responsabilités et contributions |
|---|---|
| **Mohammed Solimani** | Architecture technique, pipeline MLOps, gestion et versionnement des modèles avec MLflow, dockerisation et orchestration des services, monitoring Prometheus/Grafana, intégration continue avec GitHub Actions et déploiement final. |
| **Ahmed Masbah** | Préparation des données, feature engineering, entraînement et évaluation des modèles ML, développement frontend Next.js. |
| **Farah Hanti** | Développement backend FastAPI, conception et intégration PostgreSQL, intégration frontend/backend et tests fonctionnels. |

[Plan de sprints et responsabilités](./SAFEDEPLOY_PLAN.md) · [Recette et passation technique](./AVANCEMENT_SAFEDEPLOY.md)
