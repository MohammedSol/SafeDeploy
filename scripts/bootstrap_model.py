"""Initialize a fresh MLflow registry or verify its existing production model."""

import sys

import mlflow.pyfunc
from mlflow import MlflowClient
from mlflow.entities import ViewType
from mlflow.exceptions import MlflowException

from backend.ml import train


def verify_production(client: MlflowClient, experiment) -> None:
    try:
        version = client.get_model_version_by_alias(train.MODEL_NAME, train.MODEL_ALIAS)
    except MlflowException as exc:
        raise RuntimeError(f"Alias {train.MODEL_NAME}@{train.MODEL_ALIAS} inaccessible.") from exc

    if version.status != "READY" or not version.run_id:
        raise RuntimeError(f"La version {version.version} de production n'est pas prête.")

    run = client.get_run(version.run_id)
    if (
        experiment is None
        or experiment.lifecycle_stage != "active"
        or run.info.experiment_id != experiment.experiment_id
        or run.info.lifecycle_stage != "active"
        or run.info.status != "FINISHED"
    ):
        raise RuntimeError("Le run de production doit être terminé et actif dans sales-forecast.")

    mlflow.pyfunc.load_model(f"models:/{train.MODEL_NAME}/{version.version}")
    print(f"{train.MODEL_NAME}@{train.MODEL_ALIAS} v{version.version} est chargeable.")


def bootstrap(client: MlflowClient) -> None:
    experiment = client.get_experiment_by_name(train.EXPERIMENT_NAME)
    if client.search_registered_models(filter_string=f"name = '{train.MODEL_NAME}'", max_results=1):
        verify_production(client, experiment)
        return

    experiments = client.search_experiments(view_type=ViewType.ALL, max_results=2)
    is_fresh = (
        len(experiments) == 1
        and experiments[0].experiment_id == "0"
        and experiments[0].name == "Default"
        and experiments[0].lifecycle_stage == "active"
        and not experiments.token
        and not client.search_runs(["0"], run_view_type=ViewType.ALL, max_results=1)
        and not client.search_registered_models(max_results=1)
    )
    if experiment is not None or not is_fresh:
        raise RuntimeError("Registre MLflow non vierge sans modèle de production SafeDeploy valide.")

    train.load_train_test()
    print("Registre MLflow vierge. Initialisation de sales-model.")
    train.main()
    verify_production(client, client.get_experiment_by_name(train.EXPERIMENT_NAME))


if __name__ == "__main__":
    try:
        bootstrap(MlflowClient())
    except Exception as exc:
        print(f"Échec du bootstrap MLflow : {exc}", file=sys.stderr)
        sys.exit(1)
