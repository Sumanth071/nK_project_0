import logging
from typing import Optional
from fastapi import HTTPException, status
from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase
from pymongo import ASCENDING, DESCENDING

logger = logging.getLogger(__name__)


class DatabaseManager:
    """Manages MongoDB client lifecycle, health state, and collection indexes."""

    def __init__(self) -> None:
        self.client: Optional[AsyncIOMotorClient] = None
        self.db: Optional[AsyncIOMotorDatabase] = None
        self.connected: bool = False
        self.last_error: Optional[str] = None

    async def connect(self, uri: str, db_name: str) -> None:
        try:
            self.client = AsyncIOMotorClient(
                uri,
                serverSelectionTimeoutMS=10000,
                connectTimeoutMS=10000,
                socketTimeoutMS=20000,
                maxIdleTimeMS=45000,
                retryReads=True,
                retryWrites=True,
            )
            self.db = self.client[db_name]
            await self.db.command("ping")
            self.connected = True
            self.last_error = None
            await self.ensure_indexes()
            logger.info("Connected to MongoDB database '%s'", db_name)
        except Exception as exc:
            self.connected = False
            self.last_error = str(exc)
            logger.error("MongoDB connection failed: %s", exc)

    def set_database(self, db: AsyncIOMotorDatabase) -> None:
        """Inject a database instance (used by integration tests)."""
        self.db = db
        self.connected = True
        self.last_error = None

    async def disconnect(self) -> None:
        if self.client is not None:
            self.client.close()
        self.client = None
        self.db = None
        self.connected = False

    async def ensure_indexes(self) -> None:
        if self.db is None:
            return
        await self.db.users.create_index([("email", ASCENDING)], unique=True)
        await self.db.users.create_index([("role", ASCENDING)])

        await self.db.moderation_records.create_index([("user_id", ASCENDING), ("created_at", DESCENDING)])
        await self.db.moderation_records.create_index([("decision", ASCENDING), ("created_at", DESCENDING)])
        await self.db.moderation_records.create_index([("status", ASCENDING), ("created_at", DESCENDING)])

        await self.db.toxicity_scores.create_index([("record_id", ASCENDING)], unique=True)

        await self.db.policy_settings.create_index([("version", ASCENDING)], unique=True)
        await self.db.policy_settings.create_index([("is_active", ASCENDING)])

        await self.db.moderator_reviews.create_index([("record_id", ASCENDING), ("reviewed_at", DESCENDING)])
        await self.db.moderator_reviews.create_index([("moderator_id", ASCENDING)])

        await self.db.audit_logs.create_index([("timestamp", DESCENDING)])
        await self.db.audit_logs.create_index([("actor_id", ASCENDING)])

        await self.db.model_feedback.create_index([("record_id", ASCENDING)])
        await self.db.model_feedback.create_index([("agreed", ASCENDING)])


db_manager = DatabaseManager()


async def get_db() -> AsyncIOMotorDatabase:
    if not db_manager.connected or db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database unavailable: {db_manager.last_error or 'MongoDB not connected'}",
        )
    return db_manager.db
