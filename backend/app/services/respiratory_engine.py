"""
Local, deterministic respiratory-triage decision support (niche-scoped).
Loads curated JSON knowledge bases — no external inference required.
"""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path
from typing import Any

URGENCY_ORDER = ["LOW", "MEDIUM", "HIGH", "EMERGENCY"]


def _urgency_index(label: str) -> int:
    try:
        return URGENCY_ORDER.index(label)
    except ValueError:
        return 0


def _max_urgency(a: str, b: str) -> str:
    return a if _urgency_index(a) >= _urgency_index(b) else b


@lru_cache
def _data_dir() -> Path:
    return Path(__file__).resolve().parent.parent / "data"


@lru_cache
def load_json(name: str) -> Any:
    path = _data_dir() / name
    with open(path, encoding="utf-8") as f:
        return json.load(f)


@dataclass
class RespiratoryFeatures:
    canonical_lower: str
    symptom_labels: list[str]
    severity: int
    duration_days: int | None
    progression_lower: str
    existing_lower: str
    lifestyle_lower: str
    chief_lower: str
    matched_red_flags: list[dict[str, Any]] = field(default_factory=list)
    symptom_tokens: frozenset[str] = field(default_factory=frozenset)


def build_features(payload: dict[str, Any], canonical_text: str) -> RespiratoryFeatures:
    chief = (payload.get("chief_complaint") or "").lower()
    free = (payload.get("symptom_free_text") or "").lower()
    prog = (payload.get("progression") or "").lower()
    keywords = [str(s).lower() for s in (payload.get("symptom_keywords") or [])]
    exist = " ".join(str(x).lower() for x in (payload.get("existing_conditions_mentioned") or []))
    life = " ".join(str(x).lower() for x in (payload.get("lifestyle_factors") or []))
    blob = " ".join(
        [canonical_text.lower(), chief, free, " ".join(keywords), exist, life],
    )
    tokens = frozenset(t for t in blob.replace(",", " ").split() if len(t) > 1)
    return RespiratoryFeatures(
        canonical_lower=canonical_text.lower(),
        symptom_labels=keywords,
        severity=int(payload.get("severity") or 5),
        duration_days=payload.get("duration_days"),
        progression_lower=prog,
        existing_lower=exist,
        lifestyle_lower=life,
        chief_lower=chief,
        symptom_tokens=tokens,
    )


def _text_has(term: str, features: RespiratoryFeatures) -> bool:
    if term in features.canonical_lower:
        return True
    if term in features.chief_lower or term in features.symptom_labels:
        return True
    parts = term.split()
    if len(parts) > 1:
        return all(p in features.canonical_lower or p in " ".join(features.symptom_labels) for p in parts)
    return term in features.symptom_tokens


def _collect_red_flags(features: RespiratoryFeatures) -> list[dict[str, Any]]:
    flags_raw = load_json("respiratory_red_flags.json")
    matched: list[dict[str, Any]] = []
    worsening = any(
        w in features.progression_lower or w in features.canonical_lower
        for w in ("worsening", "worse", "declining", "deteriorat")
    )
    for rule in flags_raw:
        req = rule.get("requires") or []
        if "worsening_progression" in req and not worsening:
            continue
        pats = rule.get("patterns") or []
        if any(p.lower() in features.canonical_lower for p in pats):
            matched.append(rule)
            continue
        if any(all(tok in features.canonical_lower for tok in p.lower().split()) for p in pats if " " in p):
            matched.append(rule)
            continue
    return matched


def _red_flag_floor(flags: list[dict[str, Any]]) -> str:
    floor = "LOW"
    for fl in flags:
        floor = _max_urgency(floor, str(fl.get("floor") or "LOW"))
    return floor


def _score_condition(cond: dict[str, Any], features: RespiratoryFeatures) -> tuple[float, list[str], list[str]]:
    supporting_hits: list[str] = []
    contradict_hits: list[str] = []
    score = 0.0
    for s in cond.get("supporting_symptoms") or []:
        sl = s.lower()
        if _text_has(sl, features) or sl in features.canonical_lower:
            score += 2.5
            supporting_hits.append(s)
        elif sl.split()[0] in features.symptom_tokens:
            score += 1.0
            supporting_hits.append(s)
    for c in cond.get("contradicting_symptoms") or []:
        cl = c.lower()
        if cl in features.canonical_lower or _text_has(cl, features):
            score -= 3.0
            contradict_hits.append(c)
    for rm in cond.get("risk_modifiers") or []:
        rl = rm.lower()
        if rl in features.existing_lower or rl in features.lifestyle_lower or rl in features.canonical_lower:
            score += 1.2
    hint = cond.get("urgency_hint") or "LOW"
    if hint == "HIGH" and score >= 3:
        score += 0.5
    if hint == "MEDIUM" and score >= 4:
        score += 0.3
    return score, supporting_hits, contradict_hits


def _confidence_from_score(score: float, contradicts: list[str]) -> str:
    if contradicts and score < 2:
        return "low"
    if score >= 8:
        return "high"
    if score >= 4:
        return "medium"
    return "low"


def rank_conditions(features: RespiratoryFeatures) -> list[dict[str, Any]]:
    conds = load_json("respiratory_conditions.json")
    ranked: list[tuple[float, dict[str, Any], list[str], list[str]]] = []
    for c in conds:
        sc, sup, con = _score_condition(c, features)
        ranked.append((sc, c, sup, con))
    ranked.sort(key=lambda x: x[0], reverse=True)
    out: list[dict[str, Any]] = []
    for sc, c, sup, con in ranked[:6]:
        if sc <= 0 and len(out) >= 3:
            break
        conf = _confidence_from_score(sc, con)
        out.append(
            {
                "name": c["display_name"],
                "confidence": conf,
                "supporting_symptoms": sup[:8] or (c.get("supporting_symptoms") or [])[:3],
                "contradicting_symptoms": con,
                "similar_case_ids": [],
                "_score": sc,
                "_id": c["id"],
            }
        )
    if not out:
        c0 = conds[0]
        out.append(
            {
                "name": c0["display_name"],
                "confidence": "low",
                "supporting_symptoms": [],
                "contradicting_symptoms": [],
                "similar_case_ids": [],
                "_score": 0.0,
                "_id": c0["id"],
            }
        )
    return out


def _merge_next_steps(ranked: list[dict[str, Any]]) -> list[str]:
    seen: set[str] = set()
    steps: list[str] = []
    conds_by_id = {c["id"]: c for c in load_json("respiratory_conditions.json")}
    for h in ranked[:4]:
        cid = h.get("_id")
        if not cid or cid not in conds_by_id:
            continue
        for s in conds_by_id[cid].get("safe_next_steps") or []:
            if s not in seen:
                seen.add(s)
                steps.append(s)
    if len(steps) < 3:
        steps.append("Seek emergency care immediately for severe breathing difficulty, chest pain, confusion, or other emergency symptoms.")
    return steps[:8]


def _risk_factors_from_features(features: RespiratoryFeatures, flags: list[dict[str, Any]]) -> list[str]:
    rf: list[str] = []
    if "asthma" in features.existing_lower or "asthma" in features.canonical_lower:
        rf.append("Asthma history noted — lower threshold for escalation with respiratory symptoms.")
    if "copd" in features.existing_lower or "copd" in features.canonical_lower:
        rf.append("COPD / chronic lung disease — consider earlier in-person evaluation when dyspnea worsens.")
    if "smok" in features.lifestyle_lower or "smok" in features.canonical_lower:
        rf.append("Smoking exposure — contributes to bronchitis risk and slower recovery in some patients.")
    if "diabet" in features.existing_lower:
        rf.append("Diabetes — febrile illness may merit closer follow-up per clinician judgment.")
    if "immuno" in features.existing_lower or "chemo" in features.existing_lower:
        rf.append("Possible immunocompromise mentioned — lower threshold for in-person evaluation of fever or respiratory symptoms.")
    for fl in flags:
        msg = fl.get("patient_message")
        if msg and msg not in rf:
            rf.append(str(msg))
    if not rf:
        rf.append("No structured risk modifiers extracted beyond reported narrative — clinical exam still required.")
    return rf[:12]


def compute_urgency(
    features: RespiratoryFeatures,
    flags: list[dict[str, Any]],
    ranked_conditions: list[dict[str, Any]],
    ml_override: str | None,
) -> tuple[str, list[str]]:
    rules = load_json("respiratory_triage_rules.json")
    thr = rules.get("urgency_severity_thresholds") or {}
    u = "LOW"
    reasons: list[str] = []

    floor = _red_flag_floor(flags)
    u = _max_urgency(u, floor)
    if floor != "LOW":
        reasons.append(f"Rule-based red-flag floor set to {floor}.")

    sev = features.severity
    if sev >= int(thr.get("EMERGENCY", 9)):
        u = _max_urgency(u, "EMERGENCY")
        reasons.append(f"Patient-reported severity {sev}/10 meets the configured emergency escalation threshold.")
    elif sev >= int(thr.get("HIGH", 7)):
        u = _max_urgency(u, "HIGH")
        reasons.append(f"Severity {sev}/10 maps to HIGH urgency given current policy thresholds.")
    elif sev >= int(thr.get("MEDIUM", 5)):
        u = _max_urgency(u, "MEDIUM")
        reasons.append(f"Severity {sev}/10 maps to at least MEDIUM.")

    worsening = any(
        w in features.progression_lower or w in features.canonical_lower
        for w in ("worsening", "worse", "declin", "not improving")
    )
    dd = rules.get("duration_escalation_days") or {}
    dur = features.duration_days
    if dur is not None and dur >= int(dd.get("prolonged_cough", 14)) and (
        "cough" in features.canonical_lower or "cough" in features.symptom_labels
    ):
        u = _max_urgency(u, "MEDIUM")
        reasons.append("Prolonged cough duration triggers at least MEDIUM triage prioritization.")
    if dur is not None and dur >= int(dd.get("fever_focus", 3)) and worsening and (
        "fever" in features.canonical_lower or "fever" in features.symptom_labels
    ):
        u = _max_urgency(u, "HIGH")
        reasons.append("Fever persisting alongside worsening trajectory elevates modeled urgency.")

    top_ids = [h.get("_id") for h in ranked_conditions[:2]]
    if "pneumonia_suspicion" in top_ids and (features.severity >= 6 or worsening):
        u = _max_urgency(u, "HIGH")
        reasons.append("Pneumonia-pattern hypothesis with notable severity or worsening — HIGH urgency hint.")
    if "asthma_exacerbation" in top_ids and (
        "severe" in features.canonical_lower or features.severity >= 8 or any(
            k in features.canonical_lower for k in ("peak flow", "cannot speak", "unable to walk")
        )
    ):
        u = _max_urgency(u, "EMERGENCY")
        reasons.append("Severe asthma-type pattern with high severity or distress language — EMERGENCY triage hint.")

    dyspnea_mod = any(
        k in features.canonical_lower
        for k in ("shortness of breath", "difficulty breathing", "sob", "winded", "labored breathing")
    )
    if dyspnea_mod and features.severity >= 7:
        u = _max_urgency(u, "HIGH")
        reasons.append("Dyspnea reports with high severity score increase urgency.")

    if ml_override:
        u = _max_urgency(u, ml_override)
        reasons.append(f"Optional local classifier suggested {ml_override} (used as a tie-breaker only).")

    if not reasons:
        reasons.append("No major red-flag floor; urgency driven chiefly by severity and niche pattern scores.")
    return u, reasons


def build_local_decision_payload(
    payload: dict[str, Any],
    canonical_text: str,
    similar_case_ids: list[int],
    ml_suggested_urgency: str | None = None,
) -> dict[str, Any]:
    features = build_features(payload, canonical_text)
    features.matched_red_flags = _collect_red_flags(features)
    ranked = rank_conditions(features)
    urgency, urg_reasons = compute_urgency(features, features.matched_red_flags, ranked, ml_suggested_urgency)

    rf = _risk_factors_from_features(features, features.matched_red_flags)
    steps = _merge_next_steps(ranked)
    for h in ranked:
        h.pop("_score", None)
        h.pop("_id", None)
        h["similar_case_ids"] = similar_case_ids[:5]

    red_flag_msgs = []
    for fl in features.matched_red_flags:
        red_flag_msgs.append(f"{fl.get('id')}: {fl.get('clinician_note') or fl.get('patient_message')}")

    symptoms_that_mattered: list[str] = []
    for h in ranked[:3]:
        symptoms_that_mattered.extend(h.get("supporting_symptoms") or [])
    if features.symptom_labels:
        symptoms_that_mattered = list(dict.fromkeys(features.symptom_labels + symptoms_that_mattered))[:12]

    why_conditions = []
    for h in ranked[:3]:
        why_conditions.append(
            f"{h['name']}: overlap with reported features ({', '.join((h.get('supporting_symptoms') or [])[:4]) or 'pattern fit'})"
        )

    rules = load_json("respiratory_triage_rules.json")
    disc = str(rules.get("disclaimer") or "")

    narrative = (
        f"Local respiratory triage heuristic (adult / flu-like niche): urgency {urgency}. "
        f"{len(features.matched_red_flags) or 'No'} structured red-flag rule(s) matched from curated list. "
        "Hypotheses are ranked by symptom overlap with a small in-repo knowledge base — not a probabilistic diagnosis."
    )

    top_conf = ranked[0].get("confidence") if ranked else "low"
    ai_confidence = min(
        0.92,
        0.45 + 0.06 * min(len(symptoms_that_mattered), 8) + (0.05 if top_conf == "high" else 0),
    )

    rule_trace: list[str] = list(urg_reasons)
    for fl in features.matched_red_flags:
        rule_trace.append(f"red_flag:{fl.get('id')}")

    return {
        "urgency": urgency,
        "rule_trace": rule_trace[:20],
        "possible_conditions": ranked[:5],
        "risk_factors": rf,
        "next_steps": steps,
        "ai_confidence": round(ai_confidence, 3),
        "explainability": {
            "narrative_summary": narrative,
            "red_flags": red_flag_msgs or ["No curated red-flag phrases matched the narrative; still verify clinically."],
            "symptoms_that_mattered_most": symptoms_that_mattered or features.symptom_labels[:8],
            "model_limitations": (
                "Heuristic scoring over a narrow curated vocabulary. Does not see vitals, exam, labs, or imaging. "
                "Not calibrated probability — urgency labels summarize internal heuristics, not diagnoses."
            ),
            "why_top_conditions": why_conditions,
            "why_urgency_assigned": urg_reasons,
            "safety_disclaimer": disc,
        },
        "similar_case_ids": similar_case_ids,
    }


def validate_llm_against_heuristics(
    local_payload: dict[str, Any],
    llm_json: dict[str, Any],
    heuristic_urgency: str | None,
    heuristic_rule_trace_preview: list[str] | None,
) -> dict[str, Any]:
    """
    Optional consistency pass: contrasts LLM-named hypotheses with deterministic respiratory rankings.
    """
    loc = [str(c.get("name") or "").strip() for c in (local_payload.get("possible_conditions") or [])[:5] if c.get("name")]
    loc_lc = [x.lower() for x in loc if x]
    diagn = llm_json.get("diagnoses") if isinstance(llm_json.get("diagnoses"), list) else []
    llm_names: list[str] = []
    for d in diagn:
        if isinstance(d, dict) and (d.get("name") or "").strip():
            llm_names.append(str(d["name"]).strip())
    llm_lc = [x.lower() for x in llm_names]
    overlap = [a for a in llm_lc if any(a == b or a in b or b in a for b in loc_lc)]
    flags: list[str] = []
    if loc_lc and llm_lc and len(overlap) == 0:
        flags.append("LLM labels did not align with heuristic top hypotheses — review embeddings and clinician closure.")
    if len(llm_lc) > 0 and llm_lc[0] and loc_lc and llm_lc[0] not in overlap:
        flags.append("Top-ranked LLM label differs from rule-based champion — escalate human review caution.")
    return {
        "heuristic_hypotheses": loc[:5],
        "llm_hypotheses": llm_names[:5],
        "label_overlap_notes": overlap or [],
        "inconsistency_flags": flags or ["No major heuristic/LLM label contradictions surfaced by simple string alignment."],
        "rule_trace_preview": (heuristic_rule_trace_preview or [])[:5],
        "urgency_from_rules": heuristic_urgency or "",
    }
