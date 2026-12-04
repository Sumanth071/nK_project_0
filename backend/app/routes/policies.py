from datetime import datetime, timezone
from typing import List
from fastapi import APIRouter, Depends, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.database import get_db
from app.middleware.auth import get_current_user, require_roles
from app.models.schemas import PolicyCreateUpdate, PolicyOut
from app.services.audit import log_audit_event
from app.services.policy_engine import PolicyEngine

router = APIRouter(prefix="/policies", tags=["Policy Configuration"])


@router.get("/active", response_model=PolicyOut)
async def get_active_policy(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    policy = await PolicyEngine.get_active_policy(db)
    return PolicyOut(**PolicyEngine.serialize_policy(policy))


@router.get("", response_model=List[PolicyOut])
async def list_policy_versions(
    current_user: dict = Depends(require_roles(["admin", "moderator"])),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    docs = await db.policy_settings.find({}).sort("version", -1).to_list(length=50)
    return [PolicyOut(**PolicyEngine.serialize_policy(d)) for d in docs]


@router.put("/active", response_model=PolicyOut, status_code=status.HTTP_200_OK)
async def update_active_policy(
    payload: PolicyCreateUpdate,
    current_user: dict = Depends(require_roles(["admin"])),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    latest = await db.policy_settings.find_one({}, sort=[("version", -1)])
    next_version = (latest["version"] + 1) if latest else 1

    await db.policy_settings.update_many({"is_active": True}, {"$set": {"is_active": False}})

    now = datetime.now(timezone.utc)
    new_doc = {
        "version": next_version,
        "name": payload.name.strip(),
        "description": payload.description.strip(),
        "is_active": True,
        "thresholds": payload.thresholds.model_dump(),
        "auto_rewrite_suggestion": payload.auto_rewrite_suggestion,
        "updated_by": current_user["email"],
        "updated_at": now,
    }
    res = await db.policy_settings.insert_one(new_doc)
    new_doc["_id"] = res.inserted_id

    await log_audit_event(
        db,
        actor_id=current_user["id"],
        actor_role=current_user["role"],
        action="POLICY_UPDATED",
        target_type="policy_settings",
        target_id=str(res.inserted_id),
        metadata={"version": next_version, "name": new_doc["name"]},
    )

    return PolicyOut(**PolicyEngine.serialize_policy(new_doc))
