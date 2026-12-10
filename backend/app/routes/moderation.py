import re
from typing import Any, Dict, List, Optional
from bson import ObjectId
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.ai.explainer import toxicity_explainer
from app.ai.gemini_coach import gemini_coach
from app.ai.language import detect_language
from app.ai.rewriter import respectful_rewriter
from app.ai.toxicity import AIServiceUnavailableError, toxicity_engine
from app.database import get_db
from app.middleware.auth import get_current_user
from app.models.schemas import (
    TOXICITY_CATEGORIES,
    AICoachOut,
    AnalyzeRequest,
    ExplanationResult,
    ModerationRecordOut,
    RewriteRequest,
    RewriteResponse,
)
from app.services.audit import log_audit_event
from app.services.moderation_service import (
    analyze_and_persist,
    analyze_image_and_persist,
    fetch_record_detail,
    hydrate_records,
    regenerate_record_explanation,
)
from app.services.policy_engine import PolicyEngine

router = APIRouter(prefix="/moderation", tags=["Content Moderation & AI"])


@router.post("/analyze", response_model=ModerationRecordOut, status_code=status.HTTP_201_CREATED)
async def analyze_text(
    payload: AnalyzeRequest,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    """Run full AI toxicity detection, XAI word attribution, policy evaluation, and persist to MongoDB."""
    try:
        result = await analyze_and_persist(db, payload, current_user)
        return ModerationRecordOut(**result)
    except AIServiceUnavailableError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post("/analyze-image", response_model=ModerationRecordOut, status_code=status.HTTP_201_CREATED)
async def analyze_image(
    file: UploadFile = File(...),
    context_text: Optional[str] = Form(default=None),
    include_explanation: bool = Form(default=True),
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    """Run multimodal image safety detection, OCR + Detoxify/Captum fusion, XAI bounding boxes, and persist."""
    try:
        image_bytes = await file.read()
        result = await analyze_image_and_persist(
            db=db,
            image_bytes=image_bytes,
            filename=file.filename or "uploaded_image",
            context_text=context_text,
            include_explanation=include_explanation,
            current_user=current_user,
        )
        return ModerationRecordOut(**result)
    except AIServiceUnavailableError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post("/predict")
async def predict_toxicity_only(
    payload: AnalyzeRequest,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
) -> Dict[str, Any]:
    """Stateless toxicity prediction and policy evaluation without persistence."""
    try:
        prediction = toxicity_engine.predict(payload.text)
    except AIServiceUnavailableError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    policy = await PolicyEngine.get_active_policy(db)
    decision, review_status, triggered_rules = PolicyEngine.evaluate(prediction["scores"], policy)
    lang_info = detect_language(payload.text, payload.language_hint, toxicity_engine.model_type)

    return {
        "scores": prediction["scores"],
        "max_score": prediction["max_score"],
        "top_category": prediction["top_category"],
        "decision": decision,
        "status": review_status,
        "triggered_rules": [r.model_dump() for r in triggered_rules],
        "detected_language": lang_info.model_dump(),
        "model_version": prediction["model_version"],
        "policy_version": policy["version"],
    }


@router.post("/explain", response_model=ExplanationResult)
async def explain_text(
    payload: AnalyzeRequest,
    current_user: dict = Depends(get_current_user),
):
    """Compute real token-level Captum/SHAP explainability for a piece of text."""
    try:
        prediction = toxicity_engine.predict(payload.text)
    except AIServiceUnavailableError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    return toxicity_explainer.explain(
        toxicity_engine,
        prediction["cleaned_text"],
        prediction["top_category"],
        prediction["scores"],
    )


@router.post("/rewrite", response_model=RewriteResponse)
async def rewrite_respectfully(
    payload: RewriteRequest,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    """Generate a respectful, intent-preserving rewrite via server-side Generative AI."""
    target_text = payload.text
    record = None

    if payload.record_id:
        if not ObjectId.is_valid(payload.record_id):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Moderation record not found")
        record = await db.moderation_records.find_one({"_id": ObjectId(payload.record_id)})
        if not record:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Moderation record not found")
        if current_user["role"] == "user" and record["user_id"] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized for this record")
        target_text = record["original_text"]

    if not target_text or not target_text.strip():
        raise HTTPException(
            status_code=422,
            detail="Provide either 'record_id' or non-empty 'text' to rewrite.",
        )

    rewrite_res = await respectful_rewriter.rewrite(target_text.strip())
    if rewrite_res.available and record is not None and rewrite_res.rewritten_text:
        await db.moderation_records.update_one(
            {"_id": record["_id"]},
            {
                "$set": {
                    "rewritten_text": rewrite_res.rewritten_text,
                    "rewrite_provider": rewrite_res.provider,
                }
            },
        )
        await log_audit_event(
            db,
            actor_id=current_user["id"],
            actor_role=current_user["role"],
            action="CONTENT_REWRITTEN",
            target_type="moderation_record",
            target_id=str(record["_id"]),
            metadata={"provider": rewrite_res.provider},
        )

    return rewrite_res


@router.get("/history", response_model=List[ModerationRecordOut])
async def get_my_history(
    decision: Optional[str] = Query(default=None),
    content_type: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    skip: int = Query(default=0, ge=0),
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    query: Dict[str, Any] = {"user_id": current_user["id"]}
    if decision and decision in ("APPROVED", "FLAGGED", "BLOCKED"):
        query["decision"] = decision
    if content_type == "image":
        query["content_type"] = "image"
    elif content_type == "text":
        query["$or"] = [{"content_type": "text"}, {"content_type": {"$exists": False}}]
    if search and search.strip():
        query["original_text"] = {"$regex": re.escape(search.strip()), "$options": "i"}

    records = (
        await db.moderation_records.find(query)
        .sort("created_at", -1)
        .skip(skip)
        .limit(limit)
        .to_list(length=limit)
    )
    hydrated = await hydrate_records(db, records)
    return [ModerationRecordOut(**item) for item in hydrated]


@router.get("/dashboard-summary")
async def get_user_dashboard_summary(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
) -> Dict[str, Any]:
    uid = current_user["id"]
    records = (
        await db.moderation_records.find({"user_id": uid})
        .sort("created_at", -1)
        .limit(200)
        .to_list(length=200)
    )
    total = await db.moderation_records.count_documents({"user_id": uid})
    image_analyzed = await db.moderation_records.count_documents({"user_id": uid, "content_type": "image"})
    text_analyzed = max(0, total - image_analyzed)
    safe_count = await db.moderation_records.count_documents({"user_id": uid, "decision": "APPROVED"})
    flagged_count = await db.moderation_records.count_documents({"user_id": uid, "decision": "FLAGGED"})
    blocked_count = await db.moderation_records.count_documents({"user_id": uid, "decision": "BLOCKED"})
    toxic_count = flagged_count + blocked_count

    hydrated = await hydrate_records(db, records[:10])

    # Category averages from user's recent records
    all_recent_ids = [str(r["_id"]) for r in records]
    category_totals = {cat: 0.0 for cat in TOXICITY_CATEGORIES}
    score_count = 0
    if all_recent_ids:
        score_docs = await db.toxicity_scores.find({"record_id": {"$in": all_recent_ids}}).to_list(
            length=len(all_recent_ids)
        )
        for doc in score_docs:
            scores = doc.get("scores", {})
            for cat in TOXICITY_CATEGORIES:
                category_totals[cat] += float(scores.get(cat, 0.0))
            score_count += 1

    category_distribution = [
        {
            "category": cat.replace("_", " ").title(),
            "key": cat,
            "average_score": round((category_totals[cat] / score_count) * 100, 1) if score_count else 0.0,
        }
        for cat in TOXICITY_CATEGORIES
    ]

    return {
        "total_analyzed": total,
        "text_analyzed": text_analyzed,
        "image_analyzed": image_analyzed,
        "safe_messages": safe_count,
        "toxic_messages": toxic_count,
        "flagged_messages": flagged_count,
        "blocked_messages": blocked_count,
        "category_distribution": category_distribution,
        "recent_activity": hydrated,
    }


@router.get("/records/{record_id}", response_model=ModerationRecordOut)
async def get_record(
    record_id: str,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    detail = await fetch_record_detail(db, record_id, current_user)
    return ModerationRecordOut(**detail)


@router.post("/records/{record_id}/explain", response_model=ModerationRecordOut)
async def regenerate_explanation(
    record_id: str,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    """Compute and persist Explainable AI attributions for an existing moderation record."""
    try:
        detail = await regenerate_record_explanation(db, record_id, current_user)
        return ModerationRecordOut(**detail)
    except AIServiceUnavailableError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc


@router.post("/records/{record_id}/ai-coach", response_model=AICoachOut)
async def generate_ai_coach_insight(
    record_id: str,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    """Generate and persist dynamic Gemini contextual tone analysis & communication coaching."""
    detail = await fetch_record_detail(db, record_id, current_user)
    target_text = detail["original_text"]
    if detail.get("content_type") == "image":
        img = detail.get("image_data") or {}
        target_text = (
            " ".join(p for p in [img.get("extracted_text", ""), img.get("context_text", "")] if p).strip()
            or img.get("visual_summary")
            or target_text
        )

    coach = await gemini_coach.analyze_context(
        text=target_text,
        decision=detail["decision"],
        top_category=detail["top_category"],
        scores=detail.get("scores") or {},
        language_name=(detail.get("detected_language") or {}).get("detected_name", "English"),
    )
    if coach.available:
        await db.moderation_records.update_one(
            {"_id": ObjectId(record_id)},
            {"$set": {"ai_coach": coach.model_dump()}},
        )
    return coach
