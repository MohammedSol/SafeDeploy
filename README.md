# SafeDeploy — SalesPredict

SafeDeploy aide une équipe commerciale à suivre son chiffre d’affaires mensuel et à estimer celui du mois suivant. Elle peut consulter les tendances, comparer les modèles et retrouver les prévisions déjà enregistrées. L’application montre également la disponibilité des dépendances et les métriques d’exploitation.

## Interface

| Page | Fonction |
|---|---|
| `/` — Tableau de bord | Indicateurs de chiffre d’affaires, graphique historique et dernière prévision |
| `/sales` — Analyse des ventes | Filtre par année, graphique et tableau des ventes mensuelles |
| `/predict` — Prévisions IA | Génération d’une prévision du mois suivant et historique persistant |
| `/models` — Registre des modèles | Comparaison MAE, RMSE et R², avec identification de la version en production |
| `/monitoring` — Monitoring | Métriques de prédiction exposées par FastAPI et accès à Grafana |
| `/status` — État système | Santé FastAPI et état de PostgreSQL et MLflow vérifiés par l’API |

## Architecture de livraison

Le projet Compose `safedeploy` regroupe six services permanents sur le réseau `safedeploy_safedeploy_net`. Les services communiquent par leur nom Compose et leur port interne.

Next.js 16 (App Router), React, TypeScript, Recharts et Zod composent le frontend. FastAPI sous Python 3.11 utilise SQLAlchemy et Psycopg pour PostgreSQL 16. MLflow 2.19 enregistre les runs, les métriques et les versions, avec un registre SQLite et des artefacts servis par HTTP. Prometheus collecte les métriques et Grafana provisionne le dashboard. Les images backend et frontend utilisent des builds multi-stage et des utilisateurs non-root.

| Service | Port hôte par défaut → port interne | Contrôle de santé | Volume persistant |
|---|---|---|---|
| `postgres` | `5432 → 5432` (`5433` sur la pile locale existante) | Requête SQL sur `sales_monthly` | `safedeploy_postgres_data` |
| `mlflow` | `5000 → 5000` | `GET /health` | `safedeploy_mlflow_data` |
| `backend` (FastAPI) | `127.0.0.1:8000 → 8000` | `GET /health` vérifie PostgreSQL et le modèle | — |
| `frontend` (Next.js) | `127.0.0.1:3000 → 3000` | `GET /` | — |
| `prometheus` | `127.0.0.1:9090 → 9090` | `GET /-/ready` | `safedeploy_prometheus_data` |
| `grafana` | `127.0.0.1:3001 → 3000` | `GET /api/health` | `safedeploy_grafana_data` |

FastAPI attend PostgreSQL et MLflow en état `healthy` et la sortie du bootstrap avec le code `0`. Next.js attend FastAPI et Grafana attend Prometheus. Le navigateur appelle `http://localhost:8000` par défaut, tandis que Next.js côté serveur appelle `http://backend:8000`. La collecte Prometheus cible `backend:8000` et `prometheus:9090`. Les publications PostgreSQL et MLflow utilisent toutes les interfaces par défaut.

Les deux jobs ponctuels ne publient aucun port. `bootstrap` vérifie que `sales-model@production` est prêt et chargeable. Il initialise un registre vierge par un entraînement et échoue explicitement sur un registre incohérent. `trainer` appartient au profil `training` et s’exécute sur demande avec `make train`. Cette commande crée une version, déplace l’alias `production` et redémarre FastAPI. Lancez un seul démarrage ou entraînement à la fois par registre. Consultez `docker compose logs bootstrap` en cas d’échec.

## Données et modèles

`sales_monthly` contient une ligne par mois et son chiffre d’affaires. `predictions` conserve la date de création, le mois cible, les entrées JSON, le montant prédit et le modèle utilisé. Le SQL d’initialisation importe les ventes sur un volume PostgreSQL neuf.

L’entraînement compare la régression linéaire, Random Forest et XGBoost. Les variables utilisent le dernier chiffre d’affaires, la moyenne des trois mois précédents et le numéro du mois. Après calcul des variables, les 45 mois exploitables sont répartis en 33 mois pour les trois plis temporels et 12 mois de test final. La plus faible MAE de validation sélectionne le modèle publié. Random Forest remporte cette comparaison, et la régression linéaire obtient la plus faible MAE sur le test final. Les métriques et les résultats de la recette sont consignés dans la [passation](./AVANCEMENT_SAFEDEPLOY.md).

## Configuration locale

Copiez [`.env.example`](./.env.example) vers `.env` et renseignez localement des mots de passe dédiés.

| Variables | Usage |
|---|---|
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | Initialisation de PostgreSQL et connexion FastAPI |
| `POSTGRES_PORT`, `MLFLOW_PORT`, `BACKEND_PORT`, `FRONTEND_PORT`, `PROMETHEUS_PORT`, `GRAFANA_PORT` | Ports hôte. Conserver les ports internes de Compose |
| `MLFLOW_BACKEND_STORE_URI`, `MLFLOW_ARTIFACTS_DESTINATION` | Stockage du registre et des artefacts à conserver dans le volume MLflow |
| `MLFLOW_TRACKING_URI` | Compose fixe l’adresse interne de FastAPI et des jobs à `http://mlflow:5000` |
| `NEXT_PUBLIC_API_URL` | URL navigateur intégrée à l’image Next.js lors du build. Reconstruire le frontend si elle change |
| `INTERNAL_API_URL`, `GRAFANA_URL` | Valeurs injectées par Compose au runtime. En livraison, `http://backend:8000` pour le rendu serveur et `http://localhost:3001/d/safedeploy` pour le lien Grafana. Si le port hôte Grafana change, adapter aussi ce lien dans la configuration de déploiement |
| `CORS_ALLOWED_ORIGINS` | Liste d’origines explicites séparées par des virgules. Compose autorise par défaut `http://localhost:<FRONTEND_PORT>` |
| `GRAFANA_ADMIN_USER`, `GRAFANA_ADMIN_PASSWORD` | Compte initial du Grafana principal sur un volume neuf. Pour un compte existant, passer par la procédure d’administration de Grafana |

## Démarrage depuis un clone propre

Prérequis · Docker avec Compose v2 et les conteneurs Linux, Python 3.11 pour préparer les données, GNU Make ou PowerShell. Le test de fumée utilise Bash et Python.

1. Appliquez la configuration locale ci-dessus et vérifiez que les ports hôte sont libres.
2. Récupérez l’exemplaire de référence par un canal autorisé par le détenteur des droits et placez-le dans `backend/data/sample_-_superstore.xls`. [Tableau Public](https://public.tableau.com/app/learn/sample-data) propose des éditions Superstore. Vérifiez la version et les [conditions d’utilisation](https://www.tableau.com/tos) avant usage. L’édition de référence a l’empreinte SHA-256 `5045ed4fec49cae2cc0dfc5ab0d204ba09efa767fe00c996822499e8cc42fbbd`. L’identité du téléchargement public avec cet exemplaire reste à confirmer. Gardez le classeur et le CSV dérivé hors du dépôt. Depuis la racine, préparez `backend/data/sales.csv` avant le premier démarrage.

   ```bash
   python -m venv .venv
   source .venv/bin/activate
   python -m pip install pandas==2.2.3 xlrd==2.0.2
   python scripts/prepare_sales.py backend/data/sample_-_superstore.xls
   ```

   Sous PowerShell, utilisez `Copy-Item .env.example .env`, puis exécutez les commandes suivantes.

   ```powershell
   python -m venv .venv
   .\.venv\Scripts\python.exe -m pip install pandas==2.2.3 xlrd==2.0.2
   .\.venv\Scripts\python.exe scripts/prepare_sales.py backend/data/sample_-_superstore.xls
   ```

   Vérifiez la feuille `Orders`, les colonnes `Order Date` et `Sales`, puis l’en-tête CSV `month,revenue` et les 48 mois, du `2023-01-01` au `2026-12-01`. Les ventes de référence totalisent **2 326 534,39 USD** après import PostgreSQL. Le CSV sert aussi au bootstrap initial et au trainer.

3. Exécutez `docker compose config --quiet`, puis `make up` ou `.\scripts\dev.ps1 up`. Le build et l’entraînement initial peuvent prendre plusieurs minutes.
4. Exécutez `docker compose ps -a`. Attendez les six services `healthy` et `bootstrap` en `Exited (0)`. Ouvrez le tableau de bord sur `http://localhost:3000`, les cibles Prometheus sur `http://localhost:9090/targets` et Grafana sur `http://localhost:3001/d/safedeploy`.

Sur une machine qui héberge déjà SafeDeploy, vérifiez les ports et utilisez `docker compose --dry-run up -d` avant toute bascule. Un port occupé par une ancienne API ou un serveur Next.js local doit être libéré dans un créneau prévu ou remplacé par un port libre. En cas de changement de port, actualisez l’URL publique du backend et les origines CORS avant de reconstruire le frontend.

## Commandes

| Commande | Effet |
|---|---|
| `make up` | Construit les images et attend la disponibilité de la pile |
| `make train` | Entraîne, publie une nouvelle version, déplace l’alias `production` et redémarre FastAPI. À lancer sur une pile démarrée |
| `make smoke` | Contrôle l’API et l’accueil, crée une prédiction puis vérifie sa présence dans l’historique |
| `make logs` | Affiche les logs |
| `make down` | Arrête la pile en conservant ses volumes |
| `make clean` | Supprime les volumes du projet. Réservé à une pile jetable |

Sur Windows, `scripts/dev.ps1` fournit les mêmes cibles. Pour le test de fumée, `BACKEND_URL`, `FRONTEND_URL` et `PYTHON` peuvent être passés dans l’environnement du shell.

Si la stratégie PowerShell bloque les scripts locaux, les commandes Compose équivalentes au démarrage sont `docker compose build` puis `docker compose up -d --wait --wait-timeout 600`.

## Recette sur environnement isolé

Utilisez une VM ou un moteur Docker dédié avec des ports libres et des volumes neufs. Les noms fixes des conteneurs PostgreSQL et MLflow empêchent d’isoler cette pile sur le même moteur par le seul nom du projet Compose. Le projet historique `safedeploy-s4-validation`, ses surcharges locales et son service `backend-s5` sont réservés aux tests. Le démarrage standard utilise uniquement `docker-compose.yml`.

1. Suivez le démarrage depuis un clone propre. Exécutez `docker compose config --quiet`, puis `make up` et `docker compose ps -a`.
2. Vérifiez dans `/api/sales` que 48 mois ont été chargés. Vérifiez les trois modèles dans `/api/models/compare` et notez le numéro de la version de production.
3. Relancez `make up` et comparez à nouveau les runs et la version. Le bootstrap doit conserver la production valide.
4. Lancez `make smoke`, puis `make train`. Le smoke test doit sortir avec le code `0`. Le réentraînement doit produire une nouvelle version et l’API redémarrée doit l’annoncer.

## Monitoring et CI

Prometheus collecte le backend et ses propres métriques toutes les dix secondes. Grafana provisionne la datasource et le dashboard **SafeDeploy** au démarrage. Les volumes `prometheus_data` et `grafana_data` conservent les séries et les données Grafana. La jauge de dernière prédiction contient le montant enregistré en USD par le processus FastAPI. Elle démarre à `NaN` et le panneau affiche « aucune donnée » jusqu’à la première prédiction après chaque redémarrage. L’historique PostgreSQL reste disponible.

Pour la recette du monitoring, utilisez la pile isolée. Vérifiez les deux cibles `UP` et les six panneaux, puis produisez quelques prédictions. Attendez deux scrapes pour observer les taux et compteurs. Arrêtez uniquement le backend de test, vérifiez `DOWN` sur la cible et dans Grafana, puis redémarrez-le et vérifiez le retour à `UP`.

GitHub Actions valide chaque push sur `main`. Le job backend construit les images, initialise PostgreSQL et MLflow sur le runner et exécute pytest avec 48 mois de données synthétiques et des identifiants réservés aux tests. Le job frontend lance `npm ci`, le lint, Vitest et le build. [Plan SafeDeploy](./SAFEDEPLOY_PLAN.md)

## Sécurité, sauvegarde et limites

- Gardez les fichiers d’environnement réels, clés, sauvegardes, artefacts MLflow et données brutes hors de Git. Utilisez cette configuration sur un hôte de confiance. PostgreSQL et MLflow sont publiés sur toutes les interfaces par défaut. Pour une exposition réseau, prévoir une restriction des interfaces, une authentification adaptée et TLS avant ouverture.
- Sauvegardez PostgreSQL avec `pg_dump -Fc`, vérifiez l’archive via `pg_restore -l` et testez la restauration sur un environnement distinct. Pendant une période sans écriture MLflow, sauvegardez la base SQLite via son API de sauvegarde et copiez les artefacts dans le même lot. Contrôlez les empreintes et le chargement du modèle sauvegardé. Conservez aussi les données Grafana et Prometheus si leur historique doit être transporté.
- La série d’apprentissage est courte et la prévision est à un mois. Elle reste une estimation. Les prochaines évaluations peuvent inclure une référence saisonnière, davantage de mois et des tests de dérive. La table `predictions` conserve les entrées et la version, sans identité de l’appelant.
- Les validations locales sont consignées dans la [passation](./AVANCEMENT_SAFEDEPLOY.md). L’exécution GitHub Actions sur `main`, la recette par un coéquipier sur clone propre, les captures de livraison et les deux répétitions de la démo restent à confirmer.
