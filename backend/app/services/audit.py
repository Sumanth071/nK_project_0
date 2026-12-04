from datetime import datetime, timezone
from typing import Any, Dict, Optional
from motor.motor_asyncio import AsyncIOMotorDatabase


async def log_audit_event(
    db: AsyncIOMotorDatabase,
    actor_id: str,
    actor_role: str,
    action: str,
    target_type: str,
    target_id: str,
    metadata: Optional[Dict[str, Any]] = None,
) -> None:
    """Persist an immutable audit trail entry for security and compliance."""
    await db.audit_logs.insert_one(
        {
            "actor_id": actor_id,
            "actor_role": actor_role,
            "action": action,
            "target_type": target_type,
            "target_id": target_id,
            "metadata": metadata or {},
            "timestamp": datetime.now(timezone.utc),
        }
    )
