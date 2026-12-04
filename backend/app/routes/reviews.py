import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Query, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.database import get_db
from app.middleware.auth import require_roles
from app.models.schemas import ModerationRecordOut, ModeratorReviewCreate, ModeratorReviewOut
from app.services.audit import log_audit_event
from app.services.moderation_service import fetch_record_detail, hydrate_records

router = APIRouter(prefix="/reviews", tags=["Human Moderation"])


@router.get("/queue", response_model=List[ModerationRecordOut])
async def get_moderation_queue(
    status_filter: str = Query(default="PENDING_REVIEW"),
    decision: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    current_user: dict = Depends(require_roles(["moderator", "admin"])),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    query: Dict[str, Any] = {}
    if status_filter == "NEEDS_ATTENTION":
        query["$or"] = [{"status": "PENDING_REVIEW"}, {"decision": {"$in": ["FLAGGED", "BLOCKED"]}}]
    elif status_filter != "ALL":
        query["status"] = status_filter

    if decision and decision in ("APPROVED", "FLAGGED", "BLOCKED"):
        query["decision"] = decision
    if search and search.strip():
        query["original_text"] = {"$regex": re.escape(search.strip()), "$options": "i"}

    records = (
        await db.moderation_records.find(query)
        .sort("created_at", -1)
        .limit(limit)
        .to_list(length=limit)
    )
    hydrated = await hydrate_records(db, records)
    return [ModerationRecordOut(**item) for item in hydrated]


@router.get("/{record_id}/history", response_model=List[ModeratorReviewOut])
async def get_record_review_history(
    record_id: str,
    current_user: dict = Depends(require_roles(["moderator", "admin"])),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    docs = (
        await db.moderator_reviews.find({"record_id": record_id})
        .sort("reviewed_at", -1)
        .to_list(length=50)
    )
    return [
        ModeratorReviewOut(
            id=str(d["_id"]),
            record_id=d["record_id"],
            moderator_id=d["moderator_id"],
            moderator_name=d.get("moderator_name"),
            previous_decision=d["previous_decision"],
            final_decision=d["final_decision"],
            comment=d["comment"],
            reviewed_at=d["reviewed_at"],
        )
        for d in docs
    ]


@router.post("/{record_id}", response_model=ModerationRecordOut)
async def submit_moderator_review(
    record_id: str,
    payload: ModeratorReviewCreate,
    current_user: dict = Depends(require_roles(["moderator", "admin"])),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    if not ObjectId.is_valid(record_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Moderation record not found")

    record = await db.moderation_records.find_one({"_id": ObjectId(record_id)})
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Moderation record not found")

    previous_decision = record["decision"]
    new_status = "REVIEWED_APPROVED" if payload.final_decision == "APPROVED" else "REVIEWED_REJECTED"
    now = datetime.now(timezone.utc)

    await db.moderation_records.update_one(
        {"_id": record["_id"]},
        {"$set": {"decision": payload.final_decision, "status": new_status}},
    )

    review_doc = {
        "record_id": record_id,
        "moderator_id": current_user["id"],
        "moderator_name": current_user["full_name"],
        "previous_decision": previous_decision,
        "final_decision": payload.final_decision,
        "comment": payload.comment.strip(),
        "reviewed_at": now,
    }
    review_res = await db.moderator_reviews.insert_one(review_doc)

    # Capture structured feedback for future model evaluation & calibration
    await db.model_feedback.insert_one(
        {
            "record_id": record_id,
            "review_id": str(review_res.inserted_id),
            "original_text": record["original_text"],
            "predicted_decision": previous_decision,
            "human_decision": payload.final_decision,
            "agreed": previous_decision == payload.final_decision,
            "model_version": record["model_version"],
            "created_at": now,
        }
    )

    await log_audit_event(
        db,
        actor_id=current_user["id"],
        actor_role=current_user["role"],
        action="MODERATOR_REVIEW_SUBMITTED",
        target_type="moderation_record",
        target_id=record_id,
        metadata={
            "previous_decision": previous_decision,
            "final_decision": payload.final_decision,
        },
    )

    updated = await fetch_record_detail(db, record_id, current_user)
    return ModerationRecordOut(**updated)
