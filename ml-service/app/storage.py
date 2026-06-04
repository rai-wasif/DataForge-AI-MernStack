import json
import os
from pathlib import Path
from typing import Any


ROOT = Path(__file__).resolve().parents[2]
STORAGE_ROOT = Path(os.getenv("STORAGE_PATH", ROOT / "storage")).resolve()


def ensure_dirs() -> None:
    for name in ["uploads", "models", "reports", "exports", "jobs"]:
        (STORAGE_ROOT / name).mkdir(parents=True, exist_ok=True)


def storage_path(*parts: str) -> Path:
    ensure_dirs()
    return STORAGE_ROOT.joinpath(*parts)


def write_json(path: Path, payload: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2, default=str), encoding="utf-8")


def read_json(path: Path) -> dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))
