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
from app.services.respiratory_engine import build_local_decision_payload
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
                    .order_by(distance_expr.asc())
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
# Full pipeline orchestration
# -----------------------------------------------------------------------------

async def run_ai_pipeline(db: AsyncSession, case: ClinicalCase, payload_dict: dict[str, Any]) -> ClinicalCase:
    """Run canonicalization, embedding, similarity, local respiratory analysis; persist on case."""
    canonical_text = canonicalize_case(payload_dict)
    case.canonical_text = canonical_text

    embedding = EmbeddingService.embed_text(canonical_text)
    case.embedding = embedding

    similar = await find_similar_cases(db, embedding, case.id, limit=5)
    similar_ids = [c.id for c in similar]

    ml_hint = optional_joblib_urgency(payload_dict, canonical_text)
    local = build_local_decision_payload(payload_dict, canonical_text, similar_ids, ml_suggested_urgency=ml_hint)
    case.urgency = local.pop("urgency")
    case.rule_based_flags = local.pop("rule_trace")
    case.ml_urgency_score = URGENCY_LABELS.index(case.urgency) / 3.0 if case.urgency in URGENCY_LABELS else None

    enriched = await _maybe_enrich_narrative_with_openai(canonical_text, {**local, "urgency": case.urgency})
    enriched.pop("urgency", None)

    case.hypotheses = _normalize_conditions(enriched.get("possible_conditions") or [])
    case.risk_factors = enriched.get("risk_factors")
    case.next_steps = enriched.get("next_steps")
    case.ai_confidence = enriched.get("ai_confidence")
    case.explainability = enriched.get("explainability")

    await db.commit()
    await db.refresh(case)
    return case
