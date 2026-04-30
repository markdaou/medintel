"""Unit tests for local respiratory niche pipeline (no database)."""

import pytest

from app.services.respiratory_engine import build_local_decision_payload


def _base_payload(**kwargs):
    p = {
        "chief_complaint": "Cough and congestion",
        "symptom_keywords": ["Cough", "Congestion"],
        "symptom_free_text": "",
        "severity": 4,
        "duration_days": 3,
        "progression": "stable",
        "lifestyle_factors": [],
        "existing_conditions_mentioned": [],
        "timeline_events": [],
        "has_attachments": False,
        "age_range": "30-39",
        "sex": "female",
    }
    p.update(kwargs)
    return p


def test_local_payload_shape_without_api():
    from app.services.canonicalize import canonicalize_case

    payload = _base_payload()
    text = canonicalize_case(payload)
    out = build_local_decision_payload(payload, text, similar_case_ids=[1, 2], ml_suggested_urgency=None)
    assert out["urgency"] in ("LOW", "MEDIUM", "HIGH", "EMERGENCY")
    assert isinstance(out["rule_trace"], list)
    conds = out["possible_conditions"]
    assert len(conds) >= 1
    for c in conds:
        assert "name" in c
        assert c["confidence"] in ("low", "medium", "high")
        assert "supporting_symptoms" in c
    exp = out["explainability"]
    assert "narrative_summary" in exp
    assert "why_urgency_assigned" in exp
    assert "safety_disclaimer" in exp
    assert out["similar_case_ids"] == [1, 2]


def test_emergency_dyspnea_severity_language():
    from app.services.canonicalize import canonicalize_case

    payload = _base_payload(
        chief_complaint="Cannot breathe well at rest",
        symptom_keywords=["Shortness of breath"],
        symptom_free_text="severe shortness of breath at rest",
        severity=9,
        progression="worsening",
    )
    text = canonicalize_case(payload)
    out = build_local_decision_payload(payload, text, similar_case_ids=[], ml_suggested_urgency=None)
    assert out["urgency"] in ("HIGH", "EMERGENCY")


def test_mild_uri_low_or_medium():
    from app.services.canonicalize import canonicalize_case

    payload = _base_payload(
        chief_complaint="Stuffy nose",
        symptom_keywords=["Congestion", "Sore throat"],
        severity=2,
        duration_days=2,
        progression="improving",
    )
    text = canonicalize_case(payload)
    out = build_local_decision_payload(payload, text, similar_case_ids=[], ml_suggested_urgency=None)
    assert out["urgency"] in ("LOW", "MEDIUM")
