"""
Train an optional RandomForest urgency classifier from synthetic niche data.
Writes ``backend/app/ml/urgency_model.joblib``. The app runs fine without this file.
"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import numpy as np  # type: ignore
from sklearn.ensemble import RandomForestClassifier  # type: ignore

from app.ml.features import FEATURE_NAMES, build_urgency_feature_row  # noqa: E402

LABELS = ["LOW", "MEDIUM", "HIGH", "EMERGENCY"]


def _synthetic_rows(n: int = 600, seed: int = 42) -> tuple[np.ndarray, np.ndarray]:
    rng = np.random.default_rng(seed)
    X_list: list[list[float]] = []
    y: list[int] = []
    templates = [
        ({"severity": 3, "symptom_keywords": ["Fatigue"], "duration_days": 2, "progression": "stable"}, "LOW"),
        ({"severity": 5, "symptom_keywords": ["Cough", "Congestion"], "duration_days": 4, "progression": "stable"}, "MEDIUM"),
        ({"severity": 7, "symptom_keywords": ["Fever", "Cough"], "duration_days": 5, "progression": "worsening"}, "HIGH"),
        (
            {"severity": 9, "symptom_keywords": ["Shortness of breath"], "duration_days": 1, "progression": "worsening"},
            "EMERGENCY",
        ),
    ]
    for _ in range(n):
        base, label = templates[int(rng.integers(0, len(templates)))]
        payload = {
            **base,
            "severity": int(np.clip((base["severity"] + rng.normal(0, 1.5)), 1, 10)),
            "symptom_keywords": list(base["symptom_keywords"]),
            "duration_days": max(0, int((base.get("duration_days") or 0) + rng.integers(-2, 3))),
            "progression": base["progression"],
        }
        text = " ".join(payload["symptom_keywords"]) + " " + str(payload.get("progression", ""))
        if label in ("HIGH", "EMERGENCY"):
            text += " shortness of breath"
        row = build_urgency_feature_row(payload, text.lower())
        X_list.append(row)
        y.append(LABELS.index(label))
    return np.array(X_list, dtype=np.float64), np.array(y, dtype=np.int64)


def main() -> None:
    X, y = _synthetic_rows()
    model = RandomForestClassifier(n_estimators=80, max_depth=10, random_state=42)
    model.fit(X, y)
    out_dir = Path(__file__).resolve().parents[1] / "app" / "ml"
    out_dir.mkdir(parents=True, exist_ok=True)
    path = out_dir / "urgency_model.joblib"
    try:
        import joblib  # type: ignore

        joblib.dump({"model": model, "labels": LABELS, "feature_names": FEATURE_NAMES}, path)
    except ImportError as e:
        raise SystemExit("joblib required: pip install joblib") from e
    print(f"Wrote {path}")


if __name__ == "__main__":
    main()
