"""
MedIntel AI pipeline: canonicalization, embeddings (sentence-transformers),
pgvector similarity search, local respiratory niche heuristics, optional joblib urgency,
optional OpenAI narrative enrichment. No paid API required for core output.
"""

from __future__ import annotations

import json
import logging
import hashlib
from typing import Any

from sqlalchemy import text, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.models.case import ClinicalCase, HAS_VECTOR
from app.services.canonicalize import canonicalize_case
from app.services.respiratory_engine import build_local_decision_payload, validate_llm_against_heuristics
from app.ml.features import optional_joblib_urgency

logger = logging.getLogger(__name__)

EMBEDDING_DIM = 384
URGENCY_LABELS = ["LOW", "MEDIUM", "HIGH", "EMERGENCY"]


# -----------------------------------------------------------------------------
# Embeddings (sentence-transformers all-MiniLM-L6-v2)
# -----------------------------------------------------------------------------

class EmbeddingService:
    _model = None

    @classmethod
    def _load_model(cls):
        if cls._model is None:
            try:
                from sentence_transformers import SentenceTransformer  # type: ignore
                cls._model = SentenceTransformer("all-MiniLM-L6-v2")
            except Exception as e:  # pragma: no cover
                logger.warning("sentence-transformers unavailable, using fallback embeddings: %s", e)
                cls._model = False
        return cls._model

    @classmethod
    def embed_text(cls, text_input: str) -> list[float]:
        model = cls._load_model()
        if model and model is not False:
            vec = model.encode(text_input, normalize_embeddings=True)
            return vec.tolist()

        tokens = [t for t in (text_input or "").lower().replace("\n", " ").split(" ") if t]
        vec = [0.0] * EMBEDDING_DIM
        for tok in tokens:
            h = hashlib.sha256(tok.encode("utf-8")).digest()
            idx = int.from_bytes(h[:4], "little") % EMBEDDING_DIM
            sign = -1.0 if (h[4] & 1) else 1.0
            vec[idx] += sign
        norm = sum(v * v for v in vec) ** 0.5
        if norm > 0:
            vec = [v / norm for v in vec]
        return vec


# -----------------------------------------------------------------------------
# Similarity search (pgvector)
# -----------------------------------------------------------------------------

async def find_similar_cases(db: AsyncSession, embedding: list[float], case_id: int, limit: int = 5) -> list[ClinicalCase]:
    refs = await find_similar_case_refs(db, embedding, case_id, limit=limit)
    ids = [r["id"] for r in refs]
    cases_by_id = await _load_cases_by_id(db, ids)
    return [cases_by_id[i] for i in ids if i in cases_by_id]


async def find_similar_case_refs(
    db: AsyncSession,
    embedding: list[float],
    case_id: int,
    limit: int = 5,
) -> list[dict[str, Any]]:
    # `embedding` may be a list[float] (in-memory) or a numpy array (loaded from pgvector).
    if embedding is None:
        return []
    if len(embedding) != EMBEDDING_DIM:
        return []

    if HAS_VECTOR:
        try:
            # Use SQLAlchemy + pgvector type-safe binding (asyncpg-safe).
            # Wrap in a SAVEPOINT so any vector operator/casting error does not
            # abort the surrounding transaction used by the AI pipeline.
            async with db.begin_nested():
                distance_expr = ClinicalCase.embedding.cosine_distance(embedding).label("distance")
                stmt = (
                    select(ClinicalCase.id, distance_expr)
                    .where(ClinicalCase.id != case_id, ClinicalCase.embedding.is_not(None))
                    .order_by(ClinicalCase.diagnosis_confirmed.desc(), distance_expr.asc())
                    .limit(limit)
                )
                result = await db.execute(stmt)
                rows = result.all()
                return [{"id": int(r[0]), "distance": float(r[1])} for r in rows]
        except Exception as e:
            logger.warning("pgvector similarity search failed, using fallback: %s", e)

    result = await db.execute(
        text("SELECT id FROM cases WHERE id != :cid ORDER BY created_at DESC LIMIT :limit"),
        {"cid": case_id, "limit": limit},
    )
    rows = result.fetchall()
    return [{"id": int(r[0]), "distance": None} for r in rows]


async def _load_cases_by_id(db: AsyncSession, ids: list[int]) -> dict[int, ClinicalCase]:
    if not ids:
        return {}
    from sqlalchemy import select

    stmt = select(ClinicalCase).where(ClinicalCase.id.in_(ids))
    out = await db.execute(stmt)
    cases = list(out.scalars().all())
    return {c.id: c for c in cases}


def _summary_line(text: str | None, max_len: int = 220) -> str:
    if not text:
        return ""
    t = " ".join(text.split())
    if len(t) <= max_len:
        return t
    return t[: max_len - 1] + "…"


async def get_similar_cases_payload(db: AsyncSession, case: ClinicalCase, limit: int = 5) -> list[dict[str, Any]]:
    embedding = getattr(case, "embedding", None)
    if embedding is None:
        return []
    refs = await find_similar_case_refs(db, embedding, case.id, limit=limit)
    ids = [r["id"] for r in refs]
    cases_by_id = await _load_cases_by_id(db, ids)
    out: list[dict[str, Any]] = []
    for ref in refs:
        c = cases_by_id.get(ref["id"])
        if not c:
            continue
        kws = list(c.symptom_keywords or [])[:12]
        chief = (c.chief_complaint or "").strip()
        canon = c.canonical_text or ""
        snippet = _summary_line(canon or chief)
        sim_note = "Embedding distance in vector space (lower is closer)."
        if ref.get("distance") is None:
            sim_note = "Vector search unavailable — recent cases shown instead of similarity-ranked matches."
        out.append(
            {
                "id": c.id,
                "canonical_text": c.canonical_text,
                "chief_complaint": c.chief_complaint,
                "summary_line": snippet,
                "symptom_tags": kws,
                "diagnosis": c.confirmed_diagnosis or c.final_assessment,
                "doctor_confirmed": bool(getattr(c, "diagnosis_confirmed", False)),
                "similarity_note": sim_note,
                "distance": ref.get("distance"),
                "created_at": c.created_at,
                "urgency": c.urgency,
                "status": c.status,
            }
        )
    return out


# -----------------------------------------------------------------------------
# LLM: optional narrative enrichment only (core output is always local)
# -----------------------------------------------------------------------------

def _normalize_conditions(raw: list[dict]) -> list[dict]:
    out = []
    for c in raw:
        out.append({
            "name": c.get("name", ""),
            "confidence": c.get("confidence", "medium"),
            "supporting_symptoms": c.get("supporting_symptoms") or c.get("supporting") or [],
            "contradicting_symptoms": c.get("contradicting_symptoms") or c.get("contradicting") or [],
            "similar_case_ids": c.get("similar_case_ids", []),
        })
    return out


async def _maybe_enrich_narrative_with_openai(canonical_text: str, local_out: dict[str, Any]) -> dict[str, Any]:
    settings = get_settings()
    if not settings.OPENAI_API_KEY:
        return local_out
    try:
        from openai import AsyncOpenAI
        client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
        prompt = f"""You are assisting with educational clinical decision-support copy (respiratory triage niche only).
Given this structured case summary, write ONE short paragraph (max 4 sentences) for clinicians/students explaining triage context.
Do NOT diagnose, prescribe, or give dosages. Acknowledge uncertainty. Plain text only, no JSON.

Case summary:
{canonical_text}

Current local triage label and top hypothesis names (for context only): urgency {local_out.get('urgency')}; conditions: {[c.get('name') for c in (local_out.get('possible_conditions') or [])[:3]]}.
"""
        resp = await client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[{"role": "user", "content": prompt}],
            temperature=0.2,
        )
        para = (resp.choices[0].message.content or "").strip()
        exp = local_out.get("explainability") or {}
        exp = {**exp, "narrative_summary": para + " (OpenAI-enriched narrative; heuristics and retrieval remain local.)"}
        return {**local_out, "explainability": exp}
    except Exception as e:
        logger.warning("OpenAI narrative enrichment skipped: %s", e)
        return local_out


# -----------------------------------------------------------------------------
# LLM reasoning (after retrieval) – internal-data-only prompt
# -----------------------------------------------------------------------------

def _build_retrieval_context(case: ClinicalCase, similar_payload: list[dict[str, Any]]) -> dict[str, Any]:
    patient_summary = (case.canonical_text or case.chief_complaint or "").strip()
    cases = []
    for sc in similar_payload:
        cases.append(
            {
                "id": sc.get("id"),
                "summary": (sc.get("summary_line") or sc.get("canonical_text") or sc.get("chief_complaint") or "").strip(),
                "diagnosis": sc.get("diagnosis"),
                "doctor_confirmed": bool(sc.get("doctor_confirmed") or False),
            }
        )
    return {"patient_summary": patient_summary, "retrieved_cases": cases}


def _coerce_case_id_list(vals: Any) -> list[int]:
    out: list[int] = []
    for x in vals or []:
        try:
            if isinstance(x, bool):
                continue
            if isinstance(x, int):
                n = x
            elif isinstance(x, float):
                n = int(round(x))
            else:
                s = str(x).strip()
                if not s:
                    continue
                n = int(float(s)) if "." in s else int(s)
            if n > 0:
                out.append(n)
        except (ValueError, TypeError):
            continue
    seen: set[int] = set()
    uniq: list[int] = []
    for i in out:
        if i not in seen:
            seen.add(i)
            uniq.append(i)
    return uniq[:24]


def _sanitize_llm_output(raw: dict[str, Any]) -> dict[str, Any]:
    sanitized: dict[str, Any] = dict(raw)
    digs: list[dict[str, Any]] = []
    for d in raw.get("diagnoses") or []:
        if not isinstance(d, dict):
            continue
        nm = str(d.get("name") or "").strip()
        if not nm:
            continue
        digs.append(
            {
                "name": nm,
                "supporting_cases": _coerce_case_id_list(d.get("supporting_cases")),
                "reasoning": str(d.get("reasoning") or "").strip(),
            }
        )
    sanitized["diagnoses"] = digs[:12]
    tests = raw.get("tests")
    if isinstance(tests, list):
        sanitized["tests"] = [str(t).strip() for t in tests if str(t).strip()][:28]
    else:
        sanitized["tests"] = []
    sanitized["uncertainty"] = str(raw.get("uncertainty") or "").strip()
    sanitized["notes"] = str(raw.get("notes") or "").strip()
    return sanitized


def _heuristic_parallel_llm_payload(local_out: dict[str, Any], ctx: dict[str, Any]) -> dict[str, Any]:
    """Same JSON silhouette as GPT output, wholly derived from deterministic engine + embeddings."""
    retrieved = ctx.get("retrieved_cases") or []
    by_id: dict[int, Any] = {}
    for c in retrieved:
        try:
            cid = int(c.get("id"))
        except (TypeError, ValueError):
            continue
        by_id[cid] = c

    diagnoses: list[dict[str, Any]] = []
    for h in (local_out.get("possible_conditions") or [])[:6]:
        name = str(h.get("name") or "").strip()
        if not name:
            continue
        supporting = _coerce_case_id_list(h.get("similar_case_ids"))
        diag_bits: list[str] = []
        for sid in supporting[:5]:
            past = by_id.get(sid)
            if past and past.get("diagnosis"):
                tag = "confirmed" if past.get("doctor_confirmed") else "unconfirmed narrative"
                diag_bits.append(f"#{sid} ({tag}) {past['diagnosis']}")
        reasoning_chunks = [
            "Ranked strictly from airway heuristics correlated with pgvector-retrieved internals.",
        ]
        if diag_bits:
            reasoning_chunks.insert(0, "Parallel stewarded closures: " + "; ".join(diag_bits[:3]) + ".")
        sup_sym = ", ".join(str(x) for x in (h.get("supporting_symptoms") or [])[:5])
        if sup_sym:
            reasoning_chunks.insert(1, "Vocabulary resonance: " + sup_sym + ".")
        diagnoses.append(
            {"name": name, "supporting_cases": supporting, "reasoning": " ".join(reasoning_chunks)},
        )

    explain = local_out.get("explainability") or {}
    uncertainty = (
        str(explain.get("model_limitations") or "").strip()
        or "Insufficient external validation — treat as structured intake memo only."
    )
    retrieval_note = (
        f"Retrieval composed {len(retrieved)} stewarded parallels; confirmed cases prioritized in vector ranking."
        if retrieved
        else "No embedding-ranked parallels returned — heuristic-only scaffolding."
    )
    return {
        "diagnoses": diagnoses,
        "tests": list(local_out.get("next_steps") or [])[:28],
        "uncertainty": uncertainty[:1200],
        "notes": retrieval_note[:1200],
    }


async def run_llm_reasoning(context: dict[str, Any]) -> dict[str, Any]:
    """
    LLM step that MUST use only internal retrieved context.
    If OPENAI_API_KEY is not configured, returns a sentinel instructing callers to use heuristics.
    """
    settings = get_settings()
    if not settings.OPENAI_API_KEY:
        return {"_fallback": "heuristics"}

    patient_summary = context.get("patient_summary") or ""
    retrieved_cases = context.get("retrieved_cases") or []
    lines = []
    for c in retrieved_cases[:8]:
        cid = c.get("id")
        summ = (c.get("summary") or "").strip()
        diag = c.get("diagnosis")
        conf = "confirmed" if c.get("doctor_confirmed") else "not confirmed"
        diag_str = diag if diag else "unknown"
        lines.append(f"- Case {cid}: {summ}\n  Diagnosis: {diag_str}\n  Doctor-confirmed: {conf}")
    cases_block = "\n".join(lines) if lines else "(none)"

    prompt = f"""You are a clinical decision support assistant.

You MUST base your reasoning ONLY on the provided patient data and retrieved cases.
Do NOT use external knowledge.
If the data is insufficient, say so.

Patient:
{patient_summary}

Retrieved Cases:
{cases_block}

Tasks:
- Suggest possible diagnoses (ranked)
- Provide reasoning based ONLY on retrieved cases
- Recommend next steps or tests
- Indicate uncertainty level

For each diagnosis, reference which case(s) support it.

Return STRICT JSON with this schema:
{{
  "diagnoses": [
    {{
      "name": "",
      "supporting_cases": [],
      "reasoning": ""
    }}
  ],
  "tests": [],
  "uncertainty": "",
  "notes": ""
}}
"""
    try:
        from openai import AsyncOpenAI

        client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
        resp = await client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[{"role": "user", "content": prompt}],
            temperature=0.1,
            response_format={"type": "json_object"},
        )
        raw = (resp.choices[0].message.content or "").strip()
        data = json.loads(raw)
        if not isinstance(data, dict) or "diagnoses" not in data:
            return {"_fallback": "heuristics"}
        return _sanitize_llm_output(data)
    except Exception as e:
        logger.warning("LLM reasoning skipped/fell back: %s", e)
        return {"_fallback": "heuristics"}


async def reembed_confirmed_case(db: AsyncSession, case: ClinicalCase) -> None:
    """
    Feedback loop: when doctor confirms diagnosis, re-embed case including confirmed diagnosis.
    Keeps architecture intact by using the same embedding store (cases.embedding).
    """
    diagnosis = (case.confirmed_diagnosis or "").strip()
    if not diagnosis:
        return
    base = (case.canonical_text or "").strip()
    enriched = f"{base}\n\nDoctor-confirmed diagnosis: {diagnosis}"
    case.canonical_text = enriched
    case.embedding = EmbeddingService.embed_text(enriched)
    await db.commit()
    await db.refresh(case)


# -----------------------------------------------------------------------------
# Full pipeline orchestration
# -----------------------------------------------------------------------------

async def run_ai_pipeline(db: AsyncSession, case: ClinicalCase, payload_dict: dict[str, Any]) -> ClinicalCase:
    """Run canonicalization, embedding, similarity, local respiratory analysis; persist on case."""
    canonical_text = canonicalize_case(payload_dict)
    case.canonical_text = canonical_text

    embedding = EmbeddingService.embed_text(canonical_text)
    case.embedding = embedding

    # Similar-case retrieval (existing system, kept intact).
    similar_payload = await get_similar_cases_payload(db, case, limit=5)
    similar_ids = [int(c.get("id")) for c in similar_payload if c.get("id") is not None]

    ml_hint = optional_joblib_urgency(payload_dict, canonical_text)
    local = build_local_decision_payload(payload_dict, canonical_text, similar_ids, ml_suggested_urgency=ml_hint)
    case.urgency = local.pop("urgency")
    case.rule_based_flags = local.pop("rule_trace")
    case.ml_urgency_score = URGENCY_LABELS.index(case.urgency) / 3.0 if case.urgency in URGENCY_LABELS else None

    # LLM reasoning layer (after retrieval), strictly internal-only. Falls back to heuristics.
    ctx = _build_retrieval_context(case, similar_payload)
    llm = await run_llm_reasoning(ctx)

    heuristic_json = _heuristic_parallel_llm_payload(local, ctx)

    # Hybrid safety: always compute heuristics; use LLM if available; attach heuristic cross-check metadata.
    if isinstance(llm, dict) and llm.get("_fallback") == "heuristics":
        enriched = await _maybe_enrich_narrative_with_openai(canonical_text, {**local, "urgency": case.urgency})
        enriched.pop("urgency", None)
        base_exp = enriched.get("explainability") or {}
        narrative = base_exp.get("narrative_summary") or ""
        if narrative:
            narrative = narrative.rstrip(".") + f". Stewarded parallels cited: {len(similar_payload)} internal case(s)."
        case.hypotheses = _normalize_conditions(enriched.get("possible_conditions") or [])
        case.risk_factors = enriched.get("risk_factors")
        case.next_steps = enriched.get("next_steps")
        case.ai_confidence = enriched.get("ai_confidence")
        case.explainability = {
            **base_exp,
            "narrative_summary": narrative or base_exp.get("narrative_summary"),
            "llm_reasoning": heuristic_json,
            "reasoning_backend": "heuristic_with_embeddings",
            "heuristic_validation": validate_llm_against_heuristics(
                enriched,
                heuristic_json,
                case.urgency,
                case.rule_based_flags[:6] if case.rule_based_flags else [],
            ),
        }
    else:
        diagnoses = llm.get("diagnoses") if isinstance(llm, dict) else []
        mapped = []
        for d in (diagnoses or [])[:8]:
            if not isinstance(d, dict):
                continue
            name = str(d.get("name") or "").strip()
            if not name:
                continue
            mapped.append(
                {
                    "name": name,
                    "confidence": "medium",
                    "supporting_symptoms": [],
                    "contradicting_symptoms": [],
                    "similar_case_ids": _coerce_case_id_list(d.get("supporting_cases")),
                }
            )
        case.hypotheses = mapped or _normalize_conditions((local.get("possible_conditions") or []))
        llm_tests = llm.get("tests") if isinstance(llm.get("tests"), list) else None
        case.risk_factors = local.get("risk_factors")
        case.next_steps = llm_tests if llm_tests else local.get("next_steps")
        case.ai_confidence = local.get("ai_confidence")

        sanitized_llm = llm if isinstance(llm, dict) else {}

        merged_exp = dict(local.get("explainability") or {})
        merged_exp.update(
            {
                "llm_reasoning": sanitized_llm,
                "llm_context": ctx,
                "parallel_heuristic_view": heuristic_json,
                "reasoning_backend": "openai_gpt_mini_with_embeddings_and_heuristic_validation",
                "heuristic_validation": validate_llm_against_heuristics(
                    local,
                    sanitized_llm,
                    case.urgency,
                    case.rule_based_flags[:6] if case.rule_based_flags else [],
                ),
            }
        )
        case.explainability = merged_exp

    await db.commit()
    await db.refresh(case)
    return case
