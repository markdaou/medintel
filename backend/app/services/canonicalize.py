"""
Canonicalization: convert raw patient input into a structured medical summary string.
Used for embeddings and as input to the LLM. No PHI expansion; normalization only.
"""

from typing import Any


def _respiratory_signal_line(payload: dict[str, Any]) -> str | None:
    """Niche add-on: pulls explicit respiratory cues from keywords and prose (primary-care triage demo)."""
    keys = [str(s).lower() for s in (payload.get("symptom_keywords") or [])]
    free = (payload.get("symptom_free_text") or "").lower()
    chief = (payload.get("chief_complaint") or "").lower()
    blob = " ".join(keys) + " " + free + " " + chief
    cues: list[str] = []
    if "fever" in blob or "febrile" in blob:
        cues.append("fever_reported")
    if "cough" in blob:
        if "productive" in blob or "phlegm" in blob or "mucus" in blob:
            cues.append("cough_productive_features")
        elif "dry" in blob:
            cues.append("cough_dry_features")
        else:
            cues.append("cough_reported")
    if any(x in blob for x in ("shortness of breath", "short of breath", "sob", "difficulty breathing", "dyspnea")):
        cues.append("dyspnea_reported")
    if "wheeze" in blob or "wheezing" in blob:
        cues.append("wheeze_reported")
    if "sore throat" in blob:
        cues.append("sore_throat_reported")
    if any(x in blob for x in ("congestion", "stuffy", "sinus", "rhinorrhea", "runny nose")):
        cues.append("nasal_congestion_rhinorrhea")
    if any(x in blob for x in ("chest pain", "chest pressure", "chest tightness")):
        cues.append("chest_symptom_reported")
    if not cues:
        return None
    return "Respiratory triage signals (keyword-derived): " + ", ".join(sorted(set(cues)))


def canonicalize_case(payload: dict[str, Any]) -> str:
    """
    Produce a single structured text summary from the case submit payload.
    Design: deterministic, no model call; suitable for embedding and LLM context.
    """
    parts = []

    if payload.get("chief_complaint"):
        parts.append(f"Chief complaint: {payload['chief_complaint'].strip()}")

    if payload.get("symptom_keywords"):
        parts.append("Symptoms: " + ", ".join(payload["symptom_keywords"]))

    sig = _respiratory_signal_line(payload)
    if sig:
        parts.append(sig)

    if payload.get("symptom_free_text"):
        parts.append("Additional description: " + payload["symptom_free_text"].strip())

    parts.append(f"Severity (1-10): {payload.get('severity', 'N/A')}")

    if payload.get("duration_days") is not None:
        parts.append(f"Duration: {payload['duration_days']} days")

    if payload.get("progression"):
        parts.append("Progression: " + payload["progression"].strip())

    if payload.get("lifestyle_factors"):
        parts.append("Lifestyle factors: " + ", ".join(payload["lifestyle_factors"]))

    if payload.get("existing_conditions_mentioned"):
        parts.append("Mentioned conditions: " + ", ".join(payload["existing_conditions_mentioned"]))

    if payload.get("age_range"):
        parts.append(f"Age range: {payload['age_range']}")

    if payload.get("sex"):
        parts.append(f"Sex: {payload['sex']}")

    if payload.get("timeline_events"):
        events = payload["timeline_events"]
        if isinstance(events, list):
            for ev in events:
                if isinstance(ev, dict):
                    parts.append(f"Timeline: {ev.get('label', '')} (day {ev.get('day_offset', '?')})")

    return " | ".join(parts) if parts else "No structured information provided."
