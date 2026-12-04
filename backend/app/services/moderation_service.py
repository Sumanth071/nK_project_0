from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from bson import ObjectId
from fastapi import HTTPException, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.ai.explainer import toxicity_explainer
from app.ai.language import detect_language
from app.ai.toxicity import toxicity_engine
from app.models.schemas import AnalyzeRequest, ExplanationResult
from app.services.audit import log_audit_event
from app.services.policy_engine import PolicyEngine


def _build_record_response(
    record: dict,
    score_doc: Optional[dict],
    user_name: Optional[str] = None,
    latest_review: Optional[dict] = None,
) -> Dict[str, Any]:
    scores = (score_doc or {}).get("scores", {})
    explanation = (score_doc or {}).get(
        "explanation",
        ExplanationResult(available=False, method="none", reason="Explanation not stored").model_dump(),
    )
    return {
        "id": str(record["_id"]),
        "user_id": record["user_id"],
        "user_name": user_name,
        "original_text": record["original_text"],
        "detected_language": record["detected_language"],
        "scores": scores,
        "max_score": (score_doc or {}).get("max_score", 0.0),
        "top_category": (score_doc or {}).get("top_category", "toxicity"),
        "decision": record["decision"],
        "status": record["status"],
        "triggered_rules": record.get("triggered_rules", []),
        "explanation": explanation,
        "rewritten_text": record.get("rewritten_text"),
        "rewrite_provider": record.get("rewrite_provider"),
        "model_version": record["model_version"],
        "electra_signal": record.get("electra_signal"),
        "policy_version": record["policy_version"],
        "created_at": record["created_at"],
        "latest_review": latest_review,
    }


async def analyze_and_persist(
    db: AsyncIOMotorDatabase,
    payload: AnalyzeRequest,
    current_user: dict,
) -> Dict[str, Any]:
    """Execute full end-to-end AI moderation, explainability, policy evaluation, and MongoDB persistence."""
    lang_info = detect_language(
        payload.text,
        hint=payload.language_hint,
        detoxify_model_type=toxicity_engine.model_type,
    )

    prediction = toxicity_engine.predict(payload.text)
    policy = await PolicyEngine.get_active_policy(db)
    decision, review_status, triggered_rules = PolicyEngine.evaluate(prediction["scores"], policy)

    if payload.include_explanation:
        explanation = toxicity_explainer.explain(
            toxicity_engine,
            prediction["cleaned_text"],
            prediction["top_category"],
            prediction["scores"],
        )
    else:
        explanation = ExplanationResult(
            available=False,
            method="skipped",
            reason="Explainability skipped by request flag.",
        )

    now = datetime.now(timezone.utc)
    record_doc = {
        "user_id": current_user["id"],
        "original_text": prediction["cleaned_text"],
        "detected_language": lang_info.model_dump(),
        "decision": decision,
        "status": review_status,
        "triggered_rules": [rule.model_dump() for rule in triggered_rules],
        "rewritten_text": None,
        "rewrite_provider": None,
        "model_version": prediction["model_version"],
        "electra_signal": prediction["electra_signal"],
        "policy_version": policy["version"],
        "created_at": now,
    }
    insert_res = await db.moderation_records.insert_one(record_doc)
    record_doc["_id"] = insert_res.inserted_id
    record_id = str(insert_res.inserted_id)

    score_doc = {
        "record_id": record_id,
        "scores": prediction["scores"],
        "max_score": prediction["max_score"],
        "top_category": prediction["top_category"],
        "explanation": explanation.model_dump(),
        "created_at": now,
    }
    await db.toxicity_scores.insert_one(score_doc)

    await log_audit_event(
        db,
        actor_id=current_user["id"],
        actor_role=current_user["role"],
        action="TEXT_ANALYZED",
        target_type="moderation_record",
        target_id=record_id,
        metadata={
            "decision": decision,
            "top_category": prediction["top_category"],
            "policy_version": policy["version"],
        },
    )

    return _build_record_response(record_doc, score_doc, user_name=current_user["full_name"])


async def fetch_record_detail(
    db: AsyncIOMotorDatabase,
    record_id: str,
    requester: dict,
) -> Dict[str, Any]:
    if not ObjectId.is_valid(record_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Moderation record not found")

    record = await db.moderation_records.find_one({"_id": ObjectId(record_id)})
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Moderation record not found")

    if requester["role"] == "user" and record["user_id"] != requester["id"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to view another user's moderation record.",
        )

    score_doc = await db.toxicity_scores.find_one({"record_id": record_id})

    user_name = None
    if ObjectId.is_valid(record["user_id"]):
        owner = await db.users.find_one({"_id": ObjectId(record["user_id"])}, {"full_name": 1})
        if owner:
            user_name = owner["full_name"]

    latest_review_doc = await db.moderator_reviews.find_one(
        {"record_id": record_id},
        sort=[("reviewed_at", -1)],
    )
    latest_review = None
    if latest_review_doc:
        latest_review = {
            "id": str(latest_review_doc["_id"]),
            "moderator_id": latest_review_doc["moderator_id"],
            "moderator_name": latest_review_doc.get("moderator_name"),
            "previous_decision": latest_review_doc["previous_decision"],
            "final_decision": latest_review_doc["final_decision"],
            "comment": latest_review_doc["comment"],
            "reviewed_at": latest_review_doc["reviewed_at"],
        }

    return _build_record_response(record, score_doc, user_name=user_name, latest_review=latest_review)


async def hydrate_records(
    db: AsyncIOMotorDatabase,
    records: List[dict],
) -> List[Dict[str, Any]]:
    if not records:
        return []
    record_ids = [str(r["_id"]) for r in records]
    user_obj_ids = [ObjectId(r["user_id"]) for r in records if ObjectId.is_valid(r["user_id"])]

    score_docs = await db.toxicity_scores.find({"record_id": {"$in": record_ids}}).to_list(length=len(record_ids))
    score_map = {doc["record_id"]: doc for doc in score_docs}

    user_map: Dict[str, str] = {}
    if user_obj_ids:
        users = await db.users.find({"_id": {"$in": user_obj_ids}}, {"full_name": 1}).to_list(length=len(user_obj_ids))
        user_map = {str(u["_id"]): u["full_name"] for u in users}

    results = []
    for rec in records:
        rid = str(rec["_id"])
        results.append(_build_record_response(rec, score_map.get(rid), user_name=user_map.get(rec["user_id"])))
    return results
