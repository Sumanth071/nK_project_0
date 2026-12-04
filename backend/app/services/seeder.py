from datetime import datetime, timezone
import logging
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.middleware.auth import hash_password
from app.services.policy_engine import PolicyEngine

logger = logging.getLogger(__name__)


async def seed_initial_data(db: AsyncIOMotorDatabase) -> None:
    """Create baseline RBAC demo accounts and default policy v1 if the database is empty."""
    await PolicyEngine.get_active_policy(db)

    existing_users = await db.users.count_documents({})
    if existing_users > 0:
        return

    now = datetime.now(timezone.utc)
    demo_users = [
        {
            "full_name": "Alex Morgan (Admin)",
            "email": "admin@safetext.ai",
            "password_hash": hash_password("Admin@1234"),
            "role": "admin",
            "is_active": True,
            "preferred_language": "en",
            "created_at": now,
        },
        {
            "full_name": "Priya Nair (Moderator)",
            "email": "moderator@safetext.ai",
            "password_hash": hash_password("Moderator@1234"),
            "role": "moderator",
            "is_active": True,
            "preferred_language": "en",
            "created_at": now,
        },
        {
            "full_name": "Jordan Lee (User)",
            "email": "user@safetext.ai",
            "password_hash": hash_password("User@1234"),
            "role": "user",
            "is_active": True,
            "preferred_language": "en",
            "created_at": now,
        },
    ]
    await db.users.insert_many(demo_users)
    logger.info("Seeded default Admin, Moderator, and User accounts.")
