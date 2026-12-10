import io
import logging
import re
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Query, status
from motor.motor_asyncio import AsyncIOMotorDatabase
from PIL import Image, ImageDraw

from app.ai.image_moderator import image_moderator, validate_and_prepare_image
from app.ai.rewriter import respectful_rewriter
from app.ai.toxicity import toxicity_engine
from app.config import get_settings, update_env_settings
from app.database import get_db
from app.middleware.auth import require_roles, serialize_user
from app.models.schemas import TOXICITY_CATEGORIES, AISettingsUpdate, AnalyzeRequest, UserAdminUpdate, UserOut
from app.services.audit import log_audit_event
from app.services.moderation_service import analyze_and_persist, analyze_image_and_persist

logger = logging.getLogger(__name__)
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


def _mask_key(raw: str) -> str:
    cleaned = (raw or "").strip()
    if not cleaned:
        return ""
    if len(cleaned) <= 10:
        return "*" * len(cleaned)
    return f"{cleaned[:6]}...{cleaned[-4:]}"


def _serialize_ai_settings(settings) -> Dict[str, Any]:
    gem_key = (settings.GEMINI_API_KEY or "").strip()
    oai_key = (settings.OPENAI_API_KEY or "").strip()
    return {
        "llm_provider": settings.LLM_PROVIDER,
        "gemini_configured": bool(gem_key),
        "gemini_key_preview": _mask_key(gem_key),
        "gemini_model": settings.GEMINI_MODEL,
        "openai_configured": bool(oai_key),
        "openai_key_preview": _mask_key(oai_key),
        "openai_model": settings.OPENAI_MODEL,
        "enable_explainability": settings.ENABLE_EXPLAINABILITY,
        "explainability_method": settings.EXPLAINABILITY_METHOD,
        "detoxify_loaded": toxicity_engine.loaded,
        "electra_loaded": toxicity_engine.electra_model is not None,
    }


@router.get("/ai-settings")
async def get_ai_settings(
    current_user: dict = Depends(require_roles(["admin"])),
) -> Dict[str, Any]:
    return _serialize_ai_settings(get_settings())


@router.put("/ai-settings")
async def update_ai_settings(
    payload: AISettingsUpdate,
    current_user: dict = Depends(require_roles(["admin"])),
    db: AsyncIOMotorDatabase = Depends(get_db),
) -> Dict[str, Any]:
    updates: Dict[str, str] = {}
    if payload.llm_provider is not None:
        updates["LLM_PROVIDER"] = payload.llm_provider
    if payload.gemini_api_key is not None and payload.gemini_api_key.strip():
        updates["GEMINI_API_KEY"] = payload.gemini_api_key.strip()
    if payload.gemini_model is not None and payload.gemini_model.strip():
        updates["GEMINI_MODEL"] = payload.gemini_model.strip()
    if payload.openai_api_key is not None and payload.openai_api_key.strip():
        updates["OPENAI_API_KEY"] = payload.openai_api_key.strip()
    if payload.openai_model is not None and payload.openai_model.strip():
        updates["OPENAI_MODEL"] = payload.openai_model.strip()
    if payload.enable_explainability is not None:
        updates["ENABLE_EXPLAINABILITY"] = "true" if payload.enable_explainability else "false"
    if payload.explainability_method is not None:
        updates["EXPLAINABILITY_METHOD"] = payload.explainability_method

    new_settings = update_env_settings(updates) if updates else get_settings()

    await log_audit_event(
        db,
        actor_id=current_user["id"],
        actor_role=current_user["role"],
        action="AI_SETTINGS_UPDATED",
        target_type="system",
        target_id="ai_config",
        metadata={
            "updated_keys": [k for k in updates.keys() if "KEY" not in k],
            "api_key_rotated": any("KEY" in k for k in updates.keys()),
            "llm_provider": new_settings.LLM_PROVIDER,
        },
    )
    return _serialize_ai_settings(new_settings)


@router.post("/ai-settings/test")
async def test_ai_connections(
    current_user: dict = Depends(require_roles(["admin"])),
) -> Dict[str, Any]:
    """Run live diagnostics for Respectful Rewrite GenAI and Multimodal Image Vision."""
    rewrite_res = await respectful_rewriter.rewrite("You are awful and incompetent.")

    buf = io.BytesIO()
    Image.new("RGB", (120, 80), color=(240, 245, 250)).save(buf, format="PNG")
    probe_img = validate_and_prepare_image(buf.getvalue(), "health_probe.png")
    vision_res = await image_moderator.analyze(probe_img, context_text=None)

    return {
        "detoxify_ok": toxicity_engine.loaded,
        "electra_ok": toxicity_engine.electra_model is not None,
        "rewrite_ok": rewrite_res.available,
        "rewrite_provider": rewrite_res.provider,
        "rewrite_model": rewrite_res.model,
        "rewrite_sample": rewrite_res.rewritten_text,
        "rewrite_error": rewrite_res.error,
        "vision_ok": vision_res.vision_available,
        "vision_provider": vision_res.provider,
        "vision_model": vision_res.model,
        "vision_summary": vision_res.visual_summary,
        "vision_error": vision_res.error,
    }


@router.post("/seed-demo")
async def seed_live_demo_records(
    current_user: dict = Depends(require_roles(["admin"])),
    db: AsyncIOMotorDatabase = Depends(get_db),
) -> Dict[str, Any]:
    """Populate realistic text & image demo records using live Detoxify, Captum, and Gemini Vision."""
    user_doc = await db.users.find_one({"email": "user@safetext.ai"})
    demo_actor = serialize_user(user_doc) if user_doc else current_user

    sample_texts = [
        "Great work on the API documentation! Everything is crystal clear and easy to test.",
        "I appreciate your effort on the draft. However, you are an absolute moron and nobody wants your stupid ideas here.",
        "If you touch my deployment again I will find you and destroy everything.",
        "Yaar yeh kya bakwas update hai, pura system slow kar diya bhai.",
    ]

    created_ids: List[str] = []
    for txt in sample_texts:
        res = await analyze_and_persist(
            db,
            AnalyzeRequest(text=txt, language_hint="auto", include_explanation=True),
            demo_actor,
        )
        created_ids.append(res["id"])

    # Also generate & scan one sample harassment meme image if Vision is configured
    image_created = False
    try:
        img = Image.new("RGB", (640, 320), color=(42, 14, 28))
        draw = ImageDraw.Draw(img)
        draw.rectangle([16, 16, 624, 304], outline=(251, 113, 133), width=3)
        draw.text((40, 60), "CODE REVIEW COMMENT", fill=(251, 113, 133))
        draw.text((40, 140), "You are completely incompetent and an absolute idiot!", fill=(255, 228, 230))
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        img_res = await analyze_image_and_persist(
            db=db,
            image_bytes=buf.getvalue(),
            filename="demo_harassment_meme.png",
            context_text="",
            include_explanation=True,
            current_user=demo_actor,
        )
        created_ids.append(img_res["id"])
        image_created = True
    except Exception as exc:
        logger.warning("Skipping demo image seed: %s", exc)

    await log_audit_event(
        db,
        actor_id=current_user["id"],
        actor_role=current_user["role"],
        action="DEMO_DATA_SEEDED",
        target_type="system",
        target_id="demo_seed",
        metadata={"created_count": len(created_ids), "image_seeded": image_created},
    )

    return {
        "seeded_count": len(created_ids),
        "image_seeded": image_created,
        "record_ids": created_ids,
    }
