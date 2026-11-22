# SafeDeploy — Passation technique et préparation de la livraison

**Dernière recette locale documentée · 22 novembre 2026**

| Sprint | Statut | Résultat |
|---|---|---|
| **S1 · Données, ML et MLflow** | Validé localement | Trois modèles comparés. **Random Forest v1** porte l’alias `production` du registre principal. |
| **S2 · Backend FastAPI** | ✅ Validé | Sept routes vérifiées, import sur base neuve confirmé et **9 tests API réussis**. |
| **S3 · Interface web** | Validé localement | Six pages dans Edge, lint, build standalone et **16 tests frontend** réussis. |
| **S4 · Dockerisation** | Recette locale validée | Six services permanents dans `safedeploy`. Bootstrap et réentraînement vérifiés sur la pile isolée. |
| **S5 · Monitoring et CI** | Monitoring validé | Six panneaux Grafana et deux cibles Prometheus. CI distante sur `main` en attente. |
| **S6 · Livraison** | En préparation | Bascule, sauvegardes et persistance vérifiées. Recette depuis un clone propre et publication à venir. |

## S1 · Données et modèles

- **Données** — 48 mois de ventes Superstore agrégés dans `backend/data/sales.csv` (`month`, `revenue`), de janvier 2023 à décembre 2026. Le total importé est de **2 326 534,39 USD**.
- **Variables** — `lag_1`, `rolling_mean_3` et `month` dans `backend/ml/features.py`. Deux tests vérifient l’usage des ventes passées et l’absence de valeurs manquantes.
- **Évaluation** — 33 mois d’entraînement, trois plis chronologiques et 12 mois de test final. La prévision porte sur un mois et utilise les ventes réelles des mois précédents. Les six métriques sont identiques sur deux exécutions dans MLflow.

| Modèle | MAE validation | RMSE validation | R² validation | MAE test | RMSE test | R² test |
|---|---:|---:|---:|---:|---:|---:|
| Régression linéaire | 14 752,08 | 16 957,56 | −0,648 | **17 259,02** | **21 063,91** | **0,349** |
| Random Forest | **10 654,96** | **14 141,61** | −0,152 | 20 862,20 | 25 605,56 | 0,038 |
| XGBoost | 12 654,65 | 15 221,00 | **0,135** | 22 266,43 | 27 784,95 | −0,132 |

Random Forest a été choisi selon la **MAE moyenne de validation**, le critère fixé avant le test final. La régression linéaire a la plus faible MAE sur le test final. Les résultats sont consultables dans [MLflow · sales-forecast](http://localhost:5000/#/experiments/1).

## S2 · Backend FastAPI

- **PostgreSQL et SQLAlchemy** — `init.sql` crée les tables et charge automatiquement les 48 mois sur une base neuve. Les prévisions sont enregistrées et relues via SQLAlchemy.
- **MLflow** — FastAPI charge `models:/sales-model@production` au démarrage et signale explicitement l’échec si le modèle est introuvable. La comparaison renvoie un run par algorithme et indique la version active.
- **CORS et supervision** — Le frontend local sur le port 3000 est autorisé. `/metrics` expose les métriques HTTP, le compteur des prévisions, l’histogramme des montants et la jauge du modèle.
- **Vérifications** — 9 tests API réussis à la passation S2, notamment la persistance, les entrées invalides, le cas sans ventes et le démarrage sans modèle. La recette finale a vérifié FastAPI sur `8000` avec Random Forest v1 sur la pile principale.

## S3 · Frontend

| Besoin frontend | Route |
|---|---|
| Graphique et résumé des ventes | `GET /api/sales` · `GET /api/sales/summary` |
| Générer et afficher les prévisions | `POST /api/predictions` · `GET /api/predictions/history` |
| Comparer les modèles | `GET /api/models/compare` |
| Vérifier les services | `GET /health` · `GET /metrics` |

Les six pages ont répondu en HTTP 200 dans Edge en desktop et mobile. Navigation, filtres, graphiques et thèmes ont été vérifiés. La recette Docker de la pile principale a envoyé un seul POST depuis l’interface et a relu la prédiction après rechargement. Les instructions courantes sont dans le [README](./README.md).

## S4 · Dockerisation et consolidation

- La recette isolée a validé les images non-root, les volumes neufs, le bootstrap initial, sa réexécution idempotente et le passage de Random Forest v1 à v2 après réentraînement dans ce registre de test.
- Les six services principaux sont passés à `healthy` lors de la bascule. PostgreSQL et MLflow ont conservé leurs conteneurs et volumes. Le bootstrap a réutilisé Random Forest v1. La pile isolée a ensuite été arrêtée et ses volumes sont conservés.
- Les healthchecks actifs de PostgreSQL et MLflow restent ceux des conteneurs conservés lors de la bascule. Appliquer la configuration cible demanderait une intervention planifiée.

## S5 · Monitoring et CI

- Grafana provisionne six panneaux via la datasource Prometheus. Le test DOWN → UP a concerné le backend isolé. La pile principale collecte `backend:8000` et Prometheus lui-même.
- Les **11 tests pytest** ont réussi contre les services isolés, ainsi que le lint, les **16 tests frontend**, les builds Docker et la validation statique du workflow. Le workflow GitHub Actions sur `main` reste à exécuter et à vérifier après publication autorisée.

## S6 · Persistance et remise

- Le dump PostgreSQL a été restauré dans un conteneur jetable sans volume Docker. La sauvegarde SQLite de MLflow et ses artefacts ont été contrôlés. L’artefact de production sauvegardé reproduit **19 746,02 USD** sur les entrées de référence.
- La prédiction de recette principale pour janvier 2027 a été persistée avec Random Forest v1. Lors du redémarrage contrôlé de FastAPI et de Next.js, les **48 mois**, les **7 prédictions** présentes au début de cette recette et l’alias de production sont restés identiques. Le compteur et la jauge du processus FastAPI se réinitialisent au redémarrage.
- Avant `v1.0`, confirmer le canal d’acquisition de l’exemplaire Superstore de référence, faire dérouler le README par un coéquipier sur un clone propre, préparer le rapport et les captures expurgées, jouer deux fois la démo et vérifier GitHub Actions sur `main`. Les sauvegardes, données de référence et identifiants restent hors du dépôt.
