from __future__ import annotations

import math
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd


TARGET_HINTS = ("target", "label", "class", "churn", "outcome", "default", "risk", "price", "sales")


def clean_value(value: Any) -> Any:
    if value is None:
        return None
    if isinstance(value, (np.integer,)):
        return int(value)
    if isinstance(value, (np.floating,)):
        if math.isnan(float(value)) or math.isinf(float(value)):
            return None
        return float(value)
    if isinstance(value, (np.bool_,)):
        return bool(value)
    if pd.isna(value):
        return None
    return value


def clean_payload(value: Any) -> Any:
    if isinstance(value, dict):
        return {str(k): clean_payload(v) for k, v in value.items()}
    if isinstance(value, list):
        return [clean_payload(v) for v in value]
    return clean_value(value)


def read_dataset(file_path: str | Path) -> pd.DataFrame:
    path = Path(file_path)
    if not path.exists():
        raise FileNotFoundError(f"Dataset not found: {path}")
    if path.suffix.lower() != ".csv":
        raise ValueError("Only CSV files are supported")
    return pd.read_csv(path)


def infer_role(series: pd.Series) -> str:
    if pd.api.types.is_numeric_dtype(series):
        return "numeric"
    if pd.api.types.is_datetime64_any_dtype(series):
        return "datetime"
    parsed = pd.to_datetime(series.dropna().head(100), errors="coerce")
    if len(parsed) and parsed.notna().mean() > 0.8:
        return "datetime"
    return "categorical"


def infer_schema(df: pd.DataFrame) -> list[dict[str, Any]]:
    schema = []
    for column in df.columns:
        series = df[column]
        non_null = series.dropna()
        samples = non_null.astype(str).head(5).tolist()
        schema.append(
            {
                "name": str(column),
                "dtype": str(series.dtype),
                "role": infer_role(series),
                "missing": int(series.isna().sum()),
                "unique": int(series.nunique(dropna=True)),
                "sampleValues": samples
            }
        )
    return schema


def suggest_target(df: pd.DataFrame) -> str | None:
    if df.empty or not len(df.columns):
        return None
    lowered = {str(col).lower(): col for col in df.columns}
    for hint in TARGET_HINTS:
        for lowered_name, original in lowered.items():
            if hint in lowered_name:
                return str(original)
    return str(df.columns[-1])


def detect_problem_type(df: pd.DataFrame, target_column: str | None) -> str | None:
    if not target_column or target_column not in df.columns:
        return None
    target = df[target_column].dropna()
    unique = target.nunique()
    if unique <= 1:
        return "classification"
    if (not pd.api.types.is_numeric_dtype(target)) or unique <= 15:
        return "classification"
    return "regression"


def quality_score(df: pd.DataFrame, target_column: str | None = None) -> tuple[int, dict[str, Any]]:
    score = 100
    penalties: list[dict[str, Any]] = []
    rows = max(len(df), 1)

    for column in df.columns:
        null_rate = float(df[column].isna().mean())
        if null_rate > 0.30:
            score -= 10
            penalties.append({"column": str(column), "issue": "More than 30% missing values", "penalty": 10})
        elif null_rate > 0.05:
            score -= 5
            penalties.append({"column": str(column), "issue": "More than 5% missing values", "penalty": 5})

        if infer_role(df[column]) == "categorical":
            unique = df[column].nunique(dropna=True)
            if unique > 50 and unique / rows > 0.5:
                score -= 5
                penalties.append({"column": str(column), "issue": "High-cardinality categorical column", "penalty": 5})

    duplicate_rate = float(df.duplicated().mean()) if len(df) else 0
    if duplicate_rate > 0.02:
        score -= 5
        penalties.append({"issue": "More than 2% duplicate rows", "penalty": 5})

    imbalance = None
    if target_column and target_column in df.columns:
        counts = df[target_column].value_counts(dropna=True)
        if len(counts) > 1:
            imbalance = float(counts.max() / max(counts.min(), 1))
            if imbalance > 10:
                score -= 10
                penalties.append({"column": target_column, "issue": "Target class imbalance greater than 10:1", "penalty": 10})

    return max(0, min(100, score)), {
        "penalties": penalties,
        "duplicate_rows": int(df.duplicated().sum()),
        "duplicate_rate": round(duplicate_rate, 4),
        "target_imbalance_ratio": round(imbalance, 3) if imbalance else None
    }


def numeric_statistics(df: pd.DataFrame) -> list[dict[str, Any]]:
    stats = []
    numeric = df.select_dtypes(include=[np.number])
    for column in numeric.columns:
        series = numeric[column].dropna()
        if series.empty:
            continue
        stats.append(
            {
                "column": str(column),
                "count": int(series.count()),
                "mean": round(float(series.mean()), 4),
                "std": round(float(series.std(ddof=1)), 4) if len(series) > 1 else 0,
                "min": round(float(series.min()), 4),
                "q25": round(float(series.quantile(0.25)), 4),
                "median": round(float(series.median()), 4),
                "q75": round(float(series.quantile(0.75)), 4),
                "max": round(float(series.max()), 4),
                "skewness": round(float(series.skew()), 4) if len(series) > 2 else 0,
                "kurtosis": round(float(series.kurtosis()), 4) if len(series) > 3 else 0
            }
        )
    return stats


def distribution_payload(df: pd.DataFrame) -> dict[str, Any]:
    numeric_payload = []
    categorical_payload = []

    for column in df.select_dtypes(include=[np.number]).columns[:8]:
        series = df[column].dropna()
        if series.empty:
            continue
        counts, bins = np.histogram(series, bins=min(20, max(5, int(math.sqrt(len(series))))))
        numeric_payload.append(
            {
                "column": str(column),
                "bins": [round(float(item), 4) for item in bins[:-1]],
                "counts": [int(item) for item in counts]
            }
        )

    for column in [c for c in df.columns if c not in df.select_dtypes(include=[np.number]).columns][:8]:
        counts = df[column].fillna("Missing").astype(str).value_counts().head(12)
        categorical_payload.append(
            {
                "column": str(column),
                "values": [{"name": str(index), "count": int(value)} for index, value in counts.items()]
            }
        )

    return {"numeric": numeric_payload, "categorical": categorical_payload}


def outlier_counts(df: pd.DataFrame) -> list[dict[str, Any]]:
    payload = []
    for column in df.select_dtypes(include=[np.number]).columns:
        series = df[column].dropna()
        if len(series) < 4:
            continue
        q1 = series.quantile(0.25)
        q3 = series.quantile(0.75)
        iqr = q3 - q1
        lower = q1 - 1.5 * iqr
        upper = q3 + 1.5 * iqr
        count = int(((series < lower) | (series > upper)).sum())
        payload.append({"column": str(column), "count": count})
    return payload


def build_eda(file_path: str, target_column: str | None = None) -> dict[str, Any]:
    df = read_dataset(file_path)
    target = target_column if target_column in df.columns else suggest_target(df)
    quality, report = quality_score(df, target)

    missing = [
        {
            "column": str(column),
            "missing": int(df[column].isna().sum()),
            "missingRate": round(float(df[column].isna().mean()), 4)
        }
        for column in df.columns
    ]

    correlations = {}
    numeric = df.select_dtypes(include=[np.number])
    if len(numeric.columns) >= 2:
        correlations = clean_payload(numeric.corr(numeric_only=True).round(4).to_dict())

    target_balance = []
    if target and target in df.columns:
        target_balance = [
            {"name": str(index), "count": int(value)}
            for index, value in df[target].fillna("Missing").astype(str).value_counts().head(30).items()
        ]

    problem_type = detect_problem_type(df, target)
    highlights = {
        "row_count": int(len(df)),
        "column_count": int(len(df.columns)),
        "quality_score": quality,
        "suggested_target": target,
        "detected_problem_type": problem_type,
        "missing_columns": int(sum(1 for item in missing if item["missing"] > 0)),
        "duplicate_rows": report["duplicate_rows"]
    }

    return clean_payload(
        {
            "rows": int(len(df)),
            "columns": int(len(df.columns)),
            "schema": infer_schema(df),
            "preview": df.head(10).replace({np.nan: None}).to_dict(orient="records"),
            "suggested_target": target,
            "detected_problem_type": problem_type,
            "quality_score": quality,
            "quality_report": report,
            "highlights": highlights,
            "summary_statistics": numeric_statistics(df),
            "missing_values": missing,
            "correlations": correlations,
            "distributions": distribution_payload(df),
            "target_balance": target_balance,
            "outliers": outlier_counts(df)
        }
    )
