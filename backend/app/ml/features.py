"""Feature extraction for optional local urgency classifier (joblib)."""

from __future__ import annotations

from typing import Any


def build_urgency_feature_row(payload: dict[str, Any], canonical_lower: str) -> list[float]:
    sev = float(payload.get("severity") or 5)
    syms = payload.get("symptom_keywords") or []
    n_sym = min(len(syms), 20)
    worsening = 1.0 if any(w in canonical_lower for w in ("worsening", "worse", "declin")) else 0.0
    dur = float(payload.get("duration_days") or 0)
    dyspnea = 1.0 if any(
        k in canonical_lower for k in ("shortness of breath", "difficulty breathing", "sob", "labored breathing")
    ) else 0.0
    fever = 1.0 if "fever" in canonical_lower or any("fever" in str(s).lower() for s in syms) else 0.0
    cough = 1.0 if "cough" in canonical_lower or any("cough" in str(s).lower() for s in syms) else 0.0
    chest = 1.0 if "chest" in canonical_lower else 0.0
    return [
        sev / 10.0,
        n_sym / 15.0,
        min(dur, 30.0) / 30.0,
        worsening,
        dyspnea,
        fever,
        cough,
        chest,
    ]


FEATURE_NAMES = [
    "severity_norm",
    "num_symptoms_norm",
    "duration_norm",
    "worsening",
    "dyspnea",
    "fever",
    "cough",
    "chest_mention",
]


def optional_joblib_urgency(payload: dict[str, Any], canonical_text: str) -> str | None:
    """If ``urgency_model.joblib`` exists and loads, return LOW|MEDIUM|HIGH|EMERGENCY; else None."""
    from pathlib import Path

    path = Path(__file__).resolve().parent / "urgency_model.joblib"
    if not path.is_file():
        return None
    try:
        import joblib  # type: ignore
        import numpy as np  # type: ignore

        bundle = joblib.load(path)
        model = bundle["model"]
        labels = bundle.get("labels") or ["LOW", "MEDIUM", "HIGH", "EMERGENCY"]
        row = build_urgency_feature_row(payload, canonical_text.lower())
        x = np.array([row], dtype=np.float64)
        idx = int(model.predict(x)[0])
        if idx < 0 or idx >= len(labels):
            return None
        return str(labels[idx])
    except Exception:
        return None
