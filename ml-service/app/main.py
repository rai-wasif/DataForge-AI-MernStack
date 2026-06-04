from __future__ import annotations

import uuid
from datetime import datetime, timezone
from pathlib import Path
from threading import Lock
from typing import Any

import joblib
import numpy as np
import pandas as pd
from fastapi import BackgroundTasks, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from .eda import build_eda
from .export_api import generate_export
from .storage import ensure_dirs, read_json, storage_path, write_json
from .train import run_training_safe


app = FastAPI(title="DataForge AI ML Engine", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

ensure_dirs()
jobs: dict[str, dict[str, Any]] = {}
job_lock = Lock()


def persist_job(job_key: str) -> None:
    with job_lock:
        snapshot = jobs.get(job_key, {}).copy()
    if snapshot:
        write_json(storage_path("jobs", f"{job_key}.status.json"), snapshot)


def update_job(job_key: str, **fields: Any) -> None:
    with job_lock:
        current = jobs.setdefault(job_key, {})
        current.update(fields)
        current["updated_at"] = datetime.now(timezone.utc).isoformat()
    persist_job(job_key)


def append_log(job_id: str, message: str, progress: int | None = None) -> None:
    with job_lock:
        current = jobs.setdefault(job_id, {"logs": []})
        current.setdefault("logs", []).append(message)
        if progress is not None:
            current["progress"] = progress
        current["updated_at"] = datetime.now(timezone.utc).isoformat()
    persist_job(job_id)


def execute_training(job_id: str, payload: dict[str, Any]) -> None:
    update_job(job_id, status="running", progress=2)

    def progress(message: str, pct: int | None = None) -> None:
        append_log(job_id, message, pct)

    result = run_training_safe(payload, progress)
    if result.get("status") == "completed":
        update_job(job_id, status="completed", progress=100, run_id=result["run_id"], result=result, logs=result.get("logs", []))
    else:
        update_job(job_id, status="failed", progress=100, run_id=result.get("run_id"), result=result, error=result.get("error"))


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "dataforge-ml-engine"}


@app.post("/ml/validate")
def validate(payload: dict[str, Any]) -> dict[str, Any]:
    try:
        report = build_eda(payload["file_path"], payload.get("target_column"))
        return {
            "rows": report["rows"],
            "columns": report["columns"],
            "schema": report["schema"],
            "preview": report["preview"],
            "suggested_target": report["suggested_target"],
            "detected_problem_type": report["detected_problem_type"],
            "quality_score": report["quality_score"],
            "quality_report": report["quality_report"]
        }
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/ml/eda")
def eda(payload: dict[str, Any]) -> dict[str, Any]:
    try:
        return build_eda(payload["file_path"], payload.get("target_column"))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/ml/train")
def train(payload: dict[str, Any], background_tasks: BackgroundTasks) -> dict[str, Any]:
    run_id = f"run_{uuid.uuid4().hex[:12]}"
    job_id = f"job_{uuid.uuid4().hex[:12]}"
    payload = {**payload, "run_id": run_id, "job_id": job_id}

    update_job(
        job_id,
        job_id=job_id,
        run_id=run_id,
        status="queued",
        progress=0,
        logs=["Training job queued."],
        created_at=datetime.now(timezone.utc).isoformat()
    )
    background_tasks.add_task(execute_training, job_id, payload)
    return {"job_id": job_id, "run_id": run_id, "status": "queued", "logs": ["Training job queued."]}


@app.get("/ml/status/{job_id}")
def status(job_id: str) -> dict[str, Any]:
    if job_id not in jobs:
        path = storage_path("jobs", f"{job_id}.status.json")
        if path.exists():
            jobs[job_id] = read_json(path)
    if job_id not in jobs:
        raise HTTPException(status_code=404, detail="Job not found")
    return jobs[job_id]


@app.get("/ml/results/{run_id}")
def results(run_id: str) -> dict[str, Any]:
    path = storage_path("jobs", f"{run_id}.json")
    if not path.exists():
        raise HTTPException(status_code=404, detail="Run results not found")
    return read_json(path)


@app.get("/ml/explain/{run_id}")
def explain(run_id: str) -> dict[str, Any]:
    result = results(run_id)
    return {
        "run_id": run_id,
        "feature_importance": result.get("feature_importance", []),
        "shap_summary": result.get("shap_summary", {})
    }


@app.post("/ml/export/{run_id}")
def export(run_id: str, payload: dict[str, Any] | None = None) -> dict[str, Any]:
    _ = payload
    try:
        result = results(run_id)
        return generate_export(run_id, result)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/ml/predict")
def predict(payload: dict[str, Any]) -> dict[str, Any]:
    run_id = payload.get("run_id")
    row = payload.get("payload")
    if not run_id or not isinstance(row, dict):
        raise HTTPException(status_code=400, detail="run_id and payload object are required")

    model_path = Path(storage_path("models", f"{run_id}.joblib"))
    if not model_path.exists():
        raise HTTPException(status_code=404, detail="Model artifact not found")

    try:
        result = results(run_id)
        numeric_columns = set(result.get("numeric_columns", []))
        selected_columns = result.get("selected_columns", list(row.keys()))
        normalized_row: dict[str, Any] = {}

        for column in selected_columns:
            value = row.get(column)
            if value == "":
                value = np.nan
            if column in numeric_columns and value is not None:
                value = pd.to_numeric(value, errors="coerce")
            normalized_row[column] = value

        model = joblib.load(model_path)
        frame = pd.DataFrame([normalized_row])
        prediction = model.predict(frame)[0]
        response: dict[str, Any] = {"prediction": str(prediction)}
        if hasattr(model, "predict_proba"):
            try:
                response["probabilities"] = model.predict_proba(frame)[0].tolist()
            except Exception:
                pass
        return response
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Prediction failed: {exc}") from exc
