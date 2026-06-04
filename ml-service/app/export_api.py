from __future__ import annotations

import json
import zipfile
from pathlib import Path
from typing import Any

from .storage import storage_path


def generate_fastapi_main(schema: list[dict[str, Any]]) -> str:
    example_fields = "\n".join([f"    # {item['name']}: {item.get('dtype', 'object')}" for item in schema])
    numeric_columns = [item["name"] for item in schema if item.get("role") == "numeric"]
    return f'''from fastapi import FastAPI
import joblib
import numpy as np
import pandas as pd

app = FastAPI(title="DataForge Exported Model API", version="1.0.0")
model = joblib.load("model_pipeline.joblib")
NUMERIC_COLUMNS = {numeric_columns!r}


@app.get("/health")
def health():
    return {{"status": "ok"}}


@app.post("/predict")
def predict(payload: dict):
{example_fields if example_fields else "    # Send a JSON object with the original dataset feature columns."}
    row = dict(payload)
    for column in NUMERIC_COLUMNS:
        if row.get(column) == "":
            row[column] = np.nan
        if column in row and row[column] is not None:
            row[column] = pd.to_numeric(row[column], errors="coerce")
    df = pd.DataFrame([row])
    prediction = model.predict(df)[0]

    response = {{"prediction": str(prediction)}}
    if hasattr(model, "predict_proba"):
        try:
            response["probabilities"] = model.predict_proba(df)[0].tolist()
        except Exception:
            pass
    return response
'''


def generate_export(run_id: str, result: dict[str, Any]) -> dict[str, Any]:
    model_path = Path(result.get("artifact_paths", {}).get("model", storage_path("models", f"{run_id}.joblib")))
    if not model_path.exists():
        raise FileNotFoundError("Trained model artifact is missing")

    numeric_columns = set(result.get("numeric_columns", []))
    categorical_columns = set(result.get("categorical_columns", []))
    schema = []
    sample_input = {}
    for column in result.get("selected_columns", []):
        role = "numeric" if column in numeric_columns else "categorical" if column in categorical_columns else "feature"
        schema.append({"name": column, "dtype": role, "role": role})
        sample_input[column] = sample_value(column, role)

    export_dir = storage_path("exports")
    zip_path = export_dir / f"dataforge-export-{run_id}.zip"
    manifest = {
        "run_id": run_id,
        "task_type": result.get("task_type"),
        "target_column": result.get("target_column"),
        "best_model": result.get("best_model"),
        "files": [
            "model_pipeline.joblib",
            "main.py",
            "schema.json",
            "sample_input.json",
            "requirements.txt",
            "Dockerfile",
            "README.md"
        ]
    }

    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        archive.write(model_path, arcname="model_pipeline.joblib")
        archive.writestr("main.py", generate_fastapi_main(schema))
        archive.writestr("schema.json", json.dumps(schema, indent=2))
        archive.writestr("sample_input.json", json.dumps(sample_input, indent=2))
        archive.writestr("requirements.txt", "fastapi\nuvicorn[standard]\nnumpy\npandas\nscikit-learn\njoblib\n")
        archive.writestr(
            "Dockerfile",
            "FROM python:3.12-slim\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY . .\nEXPOSE 8080\nCMD [\"uvicorn\", \"main:app\", \"--host\", \"0.0.0.0\", \"--port\", \"8080\"]\n"
        )
        archive.writestr(
            "README.md",
            f"""# DataForge Exported Model API

This package contains the best trained DataForge AI model for run `{run_id}`.

## Run Locally

```bash
pip install -r requirements.txt
uvicorn main:app --reload --port 8080
```

Test the endpoint:

```bash
curl -X POST http://localhost:8080/predict -H "Content-Type: application/json" -d @sample_input.json
```

## Docker

```bash
docker build -t dataforge-exported-model .
docker run -p 8080:8080 dataforge-exported-model
```
"""
        )

    return {
        "zip_path": str(zip_path),
        "manifest": manifest
    }


def sample_value(column: str, role: str) -> Any:
    name = column.lower()
    if role == "numeric":
        if "tenure" in name:
            return 12
        if "total" in name:
            return 958.8
        if "monthly" in name or "charge" in name:
            return 79.9
        if "ticket" in name or "count" in name:
            return 3
        return 1
    if "contract" in name:
        return "Month-to-month"
    if "payment" in name:
        return "Electronic check"
    if "internet" in name or name.startswith("has_"):
        return "Yes"
    if "customer" in name or name.endswith("_id"):
        return "C999"
    return "sample"
