from __future__ import annotations

import os
import traceback
import uuid
from datetime import datetime, timezone
from typing import Any, Callable

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import GradientBoostingClassifier, GradientBoostingRegressor, RandomForestClassifier, RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    mean_absolute_error,
    mean_squared_error,
    precision_score,
    r2_score,
    recall_score,
    roc_auc_score
)
from sklearn.model_selection import KFold, StratifiedKFold, cross_val_score, train_test_split
from sklearn.neighbors import KNeighborsClassifier
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.svm import SVC, SVR

from .eda import clean_payload, detect_problem_type, read_dataset
from .storage import storage_path, write_json


Progress = Callable[[str, int | None], None]


def default_progress(message: str, progress: int | None = None) -> None:
    _ = message
    _ = progress


def build_preprocessor(x: pd.DataFrame) -> tuple[ColumnTransformer, list[str], list[str]]:
    numeric_columns = x.select_dtypes(include=[np.number]).columns.tolist()
    categorical_columns = [column for column in x.columns if column not in numeric_columns]

    numeric_pipe = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler())
        ]
    )
    categorical_pipe = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="most_frequent")),
            ("encoder", OneHotEncoder(handle_unknown="ignore", sparse_output=False))
        ]
    )

    transformers = []
    if numeric_columns:
        transformers.append(("num", numeric_pipe, numeric_columns))
    if categorical_columns:
        transformers.append(("cat", categorical_pipe, categorical_columns))

    if not transformers:
        raise ValueError("No trainable feature columns were found")

    return ColumnTransformer(transformers=transformers), numeric_columns, categorical_columns


def model_catalog(task_type: str) -> dict[str, Any]:
    if task_type == "classification":
        return {
            "Logistic Regression": LogisticRegression(max_iter=1200, class_weight="balanced"),
            "Random Forest": RandomForestClassifier(n_estimators=160, random_state=42, class_weight="balanced_subsample"),
            "XGBoost": GradientBoostingClassifier(random_state=42),
            "SVM": SVC(kernel="rbf", probability=True, class_weight="balanced", random_state=42),
            "KNN": KNeighborsClassifier(n_neighbors=5)
        }
    return {
        "Ridge Regression": Ridge(alpha=1.0),
        "Random Forest Regressor": RandomForestRegressor(n_estimators=160, random_state=42),
        "XGBoost Regressor": GradientBoostingRegressor(random_state=42),
        "SVR": SVR(kernel="rbf", C=1.0, epsilon=0.1)
    }


def selected_models(task_type: str, requested: list[str] | None) -> dict[str, Any]:
    catalog = model_catalog(task_type)
    if not requested:
        defaults = ["Logistic Regression", "Random Forest", "XGBoost"] if task_type == "classification" else [
            "Ridge Regression",
            "Random Forest Regressor",
            "XGBoost Regressor"
        ]
        return {name: catalog[name] for name in defaults if name in catalog}

    selected = {}
    for name in requested:
        if name in catalog:
            selected[name] = catalog[name]
    return selected or selected_models(task_type, None)


def safe_cv(task_type: str, y: pd.Series) -> Any:
    if len(y) < 8:
        return 2
    folds = min(5, max(2, len(y) // 4))
    if task_type == "classification":
        counts = y.value_counts()
        min_class = int(counts.min()) if len(counts) else 1
        folds = min(folds, min_class)
        if folds >= 2:
            return StratifiedKFold(n_splits=folds, shuffle=True, random_state=42)
        return KFold(n_splits=2, shuffle=True, random_state=42)
    return KFold(n_splits=folds, shuffle=True, random_state=42)


def split_dataset(x: pd.DataFrame, y: pd.Series, task_type: str):
    stratify = None
    if task_type == "classification":
        counts = y.value_counts()
        if len(counts) > 1 and counts.min() >= 2:
            stratify = y
    return train_test_split(x, y, test_size=0.2, random_state=42, stratify=stratify)


def diagnosis_from_scores(train_score: float, validation_score: float) -> dict[str, Any]:
    gap = train_score - validation_score
    if train_score < 0.55 and validation_score < 0.55:
        verdict = "Underfitting"
        suggestion = "Increase model capacity, add predictive features, or reduce excessive regularization."
    elif gap > 0.12:
        verdict = "Overfitting"
        suggestion = "Limit depth, add regularization, collect more rows, or simplify high-cardinality features."
    elif validation_score >= 0.70 and gap <= 0.12:
        verdict = "Good Fit"
        suggestion = "The train-validation gap is controlled. Validate on fresh data before deployment."
    else:
        verdict = "Needs Review"
        suggestion = "Performance is usable but should be checked against baseline and business cost."

    return {
        "verdict": verdict,
        "gap": round(float(gap), 4),
        "suggestion": suggestion
    }


def classification_metrics(pipeline: Pipeline, x_train, x_test, y_train, y_test) -> tuple[dict[str, Any], dict[str, Any], float, float]:
    predictions = pipeline.predict(x_test)
    train_predictions = pipeline.predict(x_train)
    labels = sorted([str(item) for item in pd.Series(y_test).dropna().unique().tolist()])
    matrix = confusion_matrix(y_test.astype(str), pd.Series(predictions).astype(str), labels=labels)

    metrics = {
        "accuracy": round(float(accuracy_score(y_test, predictions)), 4),
        "precision": round(float(precision_score(y_test, predictions, average="weighted", zero_division=0)), 4),
        "recall": round(float(recall_score(y_test, predictions, average="weighted", zero_division=0)), 4),
        "f1": round(float(f1_score(y_test, predictions, average="weighted", zero_division=0)), 4)
    }

    if hasattr(pipeline, "predict_proba") and len(pd.Series(y_test).unique()) == 2:
        try:
            probabilities = pipeline.predict_proba(x_test)[:, 1]
            metrics["roc_auc"] = round(float(roc_auc_score(y_test, probabilities)), 4)
        except Exception:
            metrics["roc_auc"] = None
    else:
        metrics["roc_auc"] = None

    train_score = float(f1_score(y_train, train_predictions, average="weighted", zero_division=0))
    validation_score = float(metrics["f1"])
    confusion = {"labels": labels, "matrix": matrix.astype(int).tolist()}
    return metrics, confusion, train_score, validation_score


def regression_metrics(pipeline: Pipeline, x_train, x_test, y_train, y_test) -> tuple[dict[str, Any], list[dict[str, Any]], float, float]:
    predictions = pipeline.predict(x_test)
    train_predictions = pipeline.predict(x_train)
    rmse = float(np.sqrt(mean_squared_error(y_test, predictions)))
    metrics = {
        "rmse": round(rmse, 4),
        "mae": round(float(mean_absolute_error(y_test, predictions)), 4),
        "r2": round(float(r2_score(y_test, predictions)), 4)
    }
    residuals = [
        {
            "actual": round(float(actual), 4),
            "predicted": round(float(predicted), 4),
            "residual": round(float(actual - predicted), 4)
        }
        for actual, predicted in list(zip(y_test, predictions))[:200]
    ]
    train_score = float(r2_score(y_train, train_predictions))
    validation_score = float(metrics["r2"])
    return metrics, residuals, train_score, validation_score


def feature_importance(pipeline: Pipeline) -> list[dict[str, Any]]:
    model = pipeline.named_steps["model"]
    preprocessor = pipeline.named_steps["preprocessor"]
    try:
        names = preprocessor.get_feature_names_out()
    except Exception:
        names = np.array([])

    importance = None
    if hasattr(model, "feature_importances_"):
        importance = np.asarray(model.feature_importances_)
    elif hasattr(model, "coef_"):
        coef = np.asarray(model.coef_)
        if coef.ndim > 1:
            coef = np.mean(np.abs(coef), axis=0)
        importance = np.abs(coef)

    if importance is None or not len(names):
        return []

    length = min(len(names), len(importance))
    rows = []
    for raw_name, value in zip(names[:length], importance[:length]):
        feature = str(raw_name).replace("num__", "").replace("cat__", "")
        rows.append({"feature": feature, "importance": round(float(value), 6)})

    return sorted(rows, key=lambda item: item["importance"], reverse=True)[:25]


def log_to_mlflow(result: dict[str, Any], model_path: str) -> str | None:
    try:
        import mlflow
    except Exception:
        return None

    tracking_uri = os.getenv("MLFLOW_TRACKING_URI")
    if tracking_uri:
        mlflow.set_tracking_uri(tracking_uri)

    try:
        mlflow.set_experiment("DataForge AI")
        with mlflow.start_run(run_name=result["run_id"]) as run:
            mlflow.set_tags(
                {
                    "project_id": result.get("project_id"),
                    "dataset_id": result.get("dataset_id"),
                    "task_type": result.get("task_type"),
                    "best_model": result.get("best_model", {}).get("name")
                }
            )
            for key, value in (result.get("metrics") or {}).items():
                if isinstance(value, (int, float)):
                    mlflow.log_metric(key, value)
            mlflow.log_artifact(model_path)
            return run.info.run_id
    except Exception:
        return None


def prepare_training_frame(payload: dict[str, Any]) -> tuple[pd.DataFrame, pd.Series, str, str, list[str]]:
    df = read_dataset(payload["file_path"])
    target_column = payload.get("target_column")
    if target_column not in df.columns:
        raise ValueError("Target column is missing from the dataset")

    selected_columns = payload.get("selected_columns") or []
    selected_columns = [column for column in selected_columns if column in df.columns and column != target_column]
    if not selected_columns:
        selected_columns = [column for column in df.columns if column != target_column]

    frame = df[selected_columns + [target_column]].dropna(subset=[target_column]).copy()
    if len(frame) < 6:
        raise ValueError("At least 6 rows with target values are required for training")

    y = frame[target_column]
    task_type = payload.get("problem_type") or detect_problem_type(frame, target_column) or "classification"
    if task_type == "regression":
        y = pd.to_numeric(y, errors="coerce")
        frame = frame.loc[y.notna()].copy()
        y = y.loc[y.notna()]
        if len(frame) < 6:
            raise ValueError("Regression target must contain at least 6 numeric rows")

    x = frame[selected_columns]
    return x, y, target_column, task_type, selected_columns


def run_training(payload: dict[str, Any], progress: Progress = default_progress) -> dict[str, Any]:
    run_id = payload.get("run_id") or f"run_{uuid.uuid4().hex[:12]}"
    logs: list[str] = []

    def emit(message: str, pct: int | None = None) -> None:
        logs.append(message)
        progress(message, pct)

    emit("Loading dataset and preparing target column.", 5)
    x, y, target_column, task_type, selected_columns = prepare_training_frame(payload)

    if len(x) > 12000:
        emit("Dataset is large; sampling 12,000 rows for responsive CPU training.", 8)
        sample = x.sample(n=12000, random_state=42)
        y = y.loc[sample.index]
        x = sample

    emit(f"Detected {task_type} task with {len(x)} rows and {len(selected_columns)} features.", 12)
    x_train, x_test, y_train, y_test = split_dataset(x, y, task_type)
    preprocessor, numeric_columns, categorical_columns = build_preprocessor(x_train)
    models = selected_models(task_type, payload.get("models"))
    scoring = "f1_weighted" if task_type == "classification" else "neg_root_mean_squared_error"
    cv = safe_cv(task_type, y_train)

    model_results = []
    best_pipeline = None
    best_score = -float("inf")
    best_result = None
    best_confusion = None
    best_residuals = []

    for index, (name, estimator) in enumerate(models.items(), start=1):
        emit(f"{name} training started with cross-validation.", 15 + int(60 * (index - 1) / max(len(models), 1)))
        pipeline = Pipeline(steps=[("preprocessor", preprocessor), ("model", estimator)])

        cv_scores = cross_val_score(pipeline, x_train, y_train, cv=cv, scoring=scoring)
        pipeline.fit(x_train, y_train)

        if task_type == "classification":
            metrics, confusion, train_score, validation_score = classification_metrics(pipeline, x_train, x_test, y_train, y_test)
            primary_score = metrics["f1"]
            display_score = primary_score
            best_payload_extra = {"confusion_matrix": confusion, "residuals": []}
        else:
            metrics, residuals, train_score, validation_score = regression_metrics(pipeline, x_train, x_test, y_train, y_test)
            primary_score = -metrics["rmse"]
            display_score = metrics["rmse"]
            best_payload_extra = {"confusion_matrix": None, "residuals": residuals}

        cv_display = float(np.mean(cv_scores))
        if task_type == "regression":
            cv_display = abs(cv_display)

        fit = diagnosis_from_scores(train_score, validation_score)
        result = {
            "name": name,
            "metrics": metrics,
            "cross_validation_score": round(cv_display, 4),
            "train_score": round(float(train_score), 4),
            "validation_score": round(float(validation_score), 4),
            "primaryScore": round(float(display_score), 4),
            "diagnosis": fit
        }
        model_results.append(result)
        emit(f"{name} completed. Diagnosis: {fit['verdict']}.", 20 + int(60 * index / max(len(models), 1)))

        if primary_score > best_score:
            best_score = primary_score
            best_pipeline = pipeline
            best_result = result
            best_confusion = best_payload_extra["confusion_matrix"]
            best_residuals = best_payload_extra["residuals"]

    if best_pipeline is None or best_result is None:
        raise ValueError("No model could be trained")

    emit(f"Best model selected: {best_result['name']}.", 84)
    importance = feature_importance(best_pipeline)
    shap_summary = {
        "mode": "feature-importance-fallback",
        "message": "Feature impact is shown from model coefficients or tree importances. Install SHAP for full waterfall and beeswarm plots.",
        "top_features": importance[:10]
    }

    model_path = storage_path("models", f"{run_id}.joblib")
    joblib.dump(best_pipeline, model_path)

    result = clean_payload(
        {
            "run_id": run_id,
            "job_id": payload.get("job_id"),
            "project_id": payload.get("project_id"),
            "dataset_id": payload.get("dataset_id"),
            "status": "completed",
            "task_type": task_type,
            "target_column": target_column,
            "selected_columns": selected_columns,
            "models_requested": list(models.keys()),
            "numeric_columns": numeric_columns,
            "categorical_columns": categorical_columns,
            "best_model": {
                "name": best_result["name"],
                "primaryScore": best_result["primaryScore"],
                "metrics": best_result["metrics"],
                "diagnosis": best_result["diagnosis"]
            },
            "model_results": model_results,
            "metrics": best_result["metrics"],
            "diagnosis": [{"model": item["name"], **item["diagnosis"]} for item in model_results],
            "feature_importance": importance,
            "confusion_matrix": best_confusion,
            "residuals": best_residuals,
            "shap_summary": shap_summary,
            "logs": logs,
            "artifact_paths": {
                "model": str(model_path),
                "result": str(storage_path("jobs", f"{run_id}.json"))
            },
            "created_at": datetime.now(timezone.utc).isoformat()
        }
    )

    mlflow_run_id = log_to_mlflow(result, str(model_path))
    if mlflow_run_id:
        result["mlflow_run_id"] = mlflow_run_id

    write_json(storage_path("jobs", f"{run_id}.json"), result)
    emit("Training artifacts and results saved.", 100)
    result["logs"] = logs
    write_json(storage_path("jobs", f"{run_id}.json"), result)
    return result


def run_training_safe(payload: dict[str, Any], progress: Progress = default_progress) -> dict[str, Any]:
    try:
        return run_training(payload, progress)
    except Exception as exc:
        error_result = {
            "run_id": payload.get("run_id"),
            "job_id": payload.get("job_id"),
            "project_id": payload.get("project_id"),
            "dataset_id": payload.get("dataset_id"),
            "status": "failed",
            "error": str(exc),
            "traceback": traceback.format_exc(),
            "logs": [f"Training failed: {exc}"],
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        if payload.get("run_id"):
            write_json(storage_path("jobs", f"{payload['run_id']}.json"), error_result)
        return error_result
