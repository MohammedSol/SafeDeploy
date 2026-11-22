#!/usr/bin/env bash
set -euo pipefail

"${PYTHON:-python}" - "${BACKEND_URL:-http://localhost:8000}" "${FRONTEND_URL:-http://localhost:3000}" <<'PY'
import json
import math
import sys
from urllib.request import Request, urlopen

backend, frontend = (url.rstrip("/") for url in sys.argv[1:])


def fetch(url, body=None, expected_type="application/json"):
    request = Request(url, data=body)
    if body is not None:
        request.add_header("Content-Type", "application/json")
    with urlopen(request, timeout=15) as response:
        content_type = response.headers.get_content_type()
        if response.status != 200 or content_type != expected_type:
            raise ValueError(f"{url}: HTTP {response.status}, Content-Type {content_type}")
        content = response.read()
    return json.loads(content) if expected_type == "application/json" else content


try:
    health = fetch(f"{backend}/health")
    if health != {"status": "ok", "database": "connected", "model": "loaded"}:
        raise ValueError(f"Backend indisponible : {health}")
    if b"SafeDeploy" not in fetch(f"{frontend}/", expected_type="text/html"):
        raise ValueError("La page d'accueil ne contient pas le titre SafeDeploy.")

    prediction = fetch(f"{backend}/api/predictions", body=b"{}")
    revenue = prediction["predicted_revenue"]
    if (
        type(prediction["id"]) is not int
        or type(revenue) not in (int, float)
        or not math.isfinite(revenue)
        or revenue < 0
        or prediction["model_name"] != "sales-model"
        or not prediction["model_version"]
    ):
        raise ValueError("Le contrat de la réponse de prédiction est invalide.")
    history = fetch(f"{backend}/api/predictions/history")
    if prediction not in history["data"]:
        raise ValueError("La prédiction ne figure pas dans l'historique.")
except (OSError, ValueError, KeyError, TypeError) as exc:
    print(f"Échec du smoke test : {exc}", file=sys.stderr)
    sys.exit(1)

print(f"Smoke test OK. Prédiction persistée, ID {prediction['id']}.")
PY
