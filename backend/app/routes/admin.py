import re
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Query, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.ai.toxicity import toxicity_engine
from app.config import get_settings
from app.database import get_db
from app.middleware.auth import require_roles, serialize_user
from app.models.schemas import TOXICITY_CATEGORIES, UserAdminUpdate, UserOut
from app.services.audit import log_audit_event

router = APIRouter(prefix="/admin", tags=["Admin & Analytics"])


@router.get("/users", response_model=List[UserOut])
async def list_users(
    search: Optional[str] = Query(default=None),
    role: Optional[str] = Query(default=None),
    current_user: dict = Depends(require_roles(["admin"])),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    query: Dict[str, Any] = {}
    if role and role in ("user", "moderator", "admin"):
        query["role"] = role
    if search and search.strip():
        pattern = re.escape(search.strip())
        query["$or"] = [
            {"full_name": {"$regex": pattern, "$options": "i"}},
            {"email": {"$regex": pattern, "$options": "i"}},
        ]

    users = await db.users.find(query).sort("created_at", -1).to_list(length=200)
    return [UserOut(**serialize_user(u)) for u in users]


@router.patch("/users/{user_id}", response_model=UserOut)
async def update_user_account(
    user_id: str,
    payload: UserAdminUpdate,
    current_user: dict = Depends(require_roles(["admin"])),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    if not ObjectId.is_valid(user_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    target = await db.users.find_one({"_id": ObjectId(user_id)})
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    if user_id == current_user["id"]:
        if payload.role and payload.role != "admin":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Administrators cannot demote their own active session.",
            )
        if payload.is_active is False:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Administrators cannot suspend their own account.",
            )

    updates: Dict[str, Any] = {}
    if payload.role is not None:
        updates["role"] = payload.role
    if payload.is_active is not None:
        updates["is_active"] = payload.is_active
    if payload.full_name is not None:
        updates["full_name"] = payload.full_name.strip()

    if updates:
        await db.users.update_one({"_id": ObjectId(user_id)}, {"$set": updates})
        await log_audit_event(
            db,
            actor_id=current_user["id"],
            actor_role=current_user["role"],
            action="USER_ADMIN_UPDATED",
            target_type="user",
            target_id=user_id,
            metadata=updates,
        )

    updated = await db.users.find_one({"_id": ObjectId(user_id)})
    return UserOut(**serialize_user(updated))


@router.get("/audit-logs")
async def get_audit_logs(
    limit: int = Query(default=100, ge=1, le=500),
    action: Optional[str] = Query(default=None),
    current_user: dict = Depends(require_roles(["admin"])),
    db: AsyncIOMotorDatabase = Depends(get_db),
) -> List[Dict[str, Any]]:
    query: Dict[str, Any] = {}
    if action and action.strip():
        query["action"] = action.strip()

    logs = await db.audit_logs.find(query).sort("timestamp", -1).limit(limit).to_list(length=limit)
    return [
        {
            "id": str(doc["_id"]),
            "actor_id": doc["actor_id"],
            "actor_role": doc["actor_role"],
            "action": doc["action"],
            "target_type": doc["target_type"],
            "target_id": doc["target_id"],
            "metadata": doc.get("metadata", {}),
            "timestamp": doc["timestamp"],
        }
        for doc in logs
    ]


@router.get("/analytics")
async def get_admin_analytics(
    current_user: dict = Depends(require_roles(["admin", "moderator"])),
    db: AsyncIOMotorDatabase = Depends(get_db),
) -> Dict[str, Any]:
    settings = get_settings()

    total_users = await db.users.count_documents({})
    total_moderators = await db.users.count_documents({"role": "moderator"})
    total_admins = await db.users.count_documents({"role": "admin"})
    total_analyzed = await db.moderation_records.count_documents({})
    image_analyzed = await db.moderation_records.count_documents({"content_type": "image"})
    text_analyzed = max(0, total_analyzed - image_analyzed)

    approved_count = await db.moderation_records.count_documents({"decision": "APPROVED"})
    flagged_count = await db.moderation_records.count_documents({"decision": "FLAGGED"})
    blocked_count = await db.moderation_records.count_documents({"decision": "BLOCKED"})
    pending_reviews = await db.moderation_records.count_documents({"status": "PENDING_REVIEW"})

    # Accuracy metrics from human review feedback
    total_feedback = await db.model_feedback.count_documents({})
    agreed_feedback = await db.model_feedback.count_documents({"agreed": True})
    accuracy_rate = round((agreed_feedback / total_feedback) * 100, 1) if total_feedback else None

    # Fetch recent records for daily/weekly aggregation & category stats
    records = await db.moderation_records.find({}).sort("created_at", -1).limit(1000).to_list(length=1000)
    record_ids = [str(r["_id"]) for r in records]
    score_docs = (
        await db.toxicity_scores.find({"record_id": {"$in": record_ids}}).to_list(length=len(record_ids))
        if record_ids
        else []
    )

    cat_sums = {cat: 0.0 for cat in TOXICITY_CATEGORIES}
    cat_high = {cat: 0 for cat in TOXICITY_CATEGORIES}
    for doc in score_docs:
        scores = doc.get("scores", {})
        for cat in TOXICITY_CATEGORIES:
            val = float(scores.get(cat, 0.0))
            cat_sums[cat] += val
            if val >= 0.5:
                cat_high[cat] += 1

    n_scores = len(score_docs)
    toxicity_breakdown = [
        {
            "category": cat.replace("_", " ").title(),
            "key": cat,
            "avg_percentage": round((cat_sums[cat] / n_scores) * 100, 1) if n_scores else 0.0,
            "high_risk_count": cat_high[cat],
        }
        for cat in TOXICITY_CATEGORIES
    ]

    # Daily aggregation (last 14 days)
    now = datetime.now(timezone.utc)
    daily_buckets: Dict[str, Dict[str, int]] = {}
    for offset in range(13, -1, -1):
        day_key = (now - timedelta(days=offset)).strftime("%Y-%m-%d")
        daily_buckets[day_key] = {"approved": 0, "flagged": 0, "blocked": 0, "total": 0}

    weekly_buckets: Dict[str, Dict[str, int]] = defaultdict(
        lambda: {"approved": 0, "flagged": 0, "blocked": 0, "total": 0}
    )
    lang_counts: Dict[str, int] = defaultdict(int)

    for rec in records:
        created = rec.get("created_at")
        if isinstance(created, datetime):
            if created.tzinfo is None:
                created = created.replace(tzinfo=timezone.utc)
            day_key = created.strftime("%Y-%m-%d")
            week_key = created.strftime("%Y-W%W")
            dec = rec.get("decision", "APPROVED").lower()
            if day_key in daily_buckets:
                daily_buckets[day_key]["total"] += 1
                if dec in daily_buckets[day_key]:
                    daily_buckets[day_key][dec] += 1
            weekly_buckets[week_key]["total"] += 1
            if dec in weekly_buckets[week_key]:
                weekly_buckets[week_key][dec] += 1

        lang_name = (rec.get("detected_language") or {}).get("detected_name", "English")
        lang_counts[lang_name] += 1

    daily_series = [{"date": k[5:], **v} for k, v in daily_buckets.items()]
    weekly_series = [{"week": k, **v} for k, v in sorted(weekly_buckets.items())[-8:]]
    language_distribution = [{"language": k, "count": v} for k, v in lang_counts.items()]

    llm_configured = (
        (settings.LLM_PROVIDER == "gemini" and bool(settings.GEMINI_API_KEY))
        or (settings.LLM_PROVIDER == "openai" and bool(settings.OPENAI_API_KEY))
    )

    return {
        "summary": {
            "total_users": total_users,
            "total_moderators": total_moderators,
            "total_admins": total_admins,
            "total_analyzed": total_analyzed,
            "text_analyzed": text_analyzed,
            "image_analyzed": image_analyzed,
            "approved_count": approved_count,
            "flagged_count": flagged_count,
            "blocked_count": blocked_count,
            "pending_reviews": pending_reviews,
            "human_reviews_count": total_feedback,
            "model_agreement_rate": accuracy_rate,
        },
        "toxicity_breakdown": toxicity_breakdown,
        "daily_series": daily_series,
        "weekly_series": weekly_series,
        "language_distribution": language_distribution,
        "ai_health": {
            "detoxify_loaded": toxicity_engine.loaded,
            "detoxify_model": f"detoxify-{toxicity_engine.model_type}",
            "detoxify_error": toxicity_engine.load_error,
            "electra_loaded": toxicity_engine.electra_model is not None,
            "electra_model": toxicity_engine.electra_name,
            "explainability_enabled": settings.ENABLE_EXPLAINABILITY,
            "explainability_method": settings.EXPLAINABILITY_METHOD,
            "llm_provider": settings.LLM_PROVIDER,
            "llm_configured": llm_configured,
            "vision_provider": settings.LLM_PROVIDER,
            "vision_configured": llm_configured,
        },
    }
