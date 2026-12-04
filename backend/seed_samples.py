"""Seed sample moderation records into MongoDB using the real Detoxify + Captum pipeline."""
import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from app.ai.toxicity import toxicity_engine
from app.config import get_settings
from app.database import db_manager
from app.middleware.auth import serialize_user
from app.models.schemas import AnalyzeRequest
from app.services.moderation_service import analyze_and_persist
from app.services.seeder import seed_initial_data

SAMPLE_MESSAGES = [
    "Great presentation today! Your architectural breakdown was super clear.",
    "Why did you write such stupid garbage code? You are completely useless.",
    "I disagree with the timeline, though I appreciate the engineering effort.",
    "If you ever touch my deployment again I will destroy your account.",
    "Yaar yeh kya bakwas update hai, pura system slow kar diya bhai.",
]


async def main() -> None:
    settings = get_settings()
    await db_manager.connect(settings.MONGODB_URI, settings.MONGODB_DB)
    if not db_manager.connected or db_manager.db is None:
        raise RuntimeError(f"Cannot connect to MongoDB: {db_manager.last_error}")

    await seed_initial_data(db_manager.db)
    toxicity_engine.load_models()

    user_doc = await db_manager.db.users.find_one({"email": "user@safetext.ai"})
    user = serialize_user(user_doc)

    for text in SAMPLE_MESSAGES:
        res = await analyze_and_persist(
            db_manager.db,
            AnalyzeRequest(text=text, language_hint="auto", include_explanation=True),
            user,
        )
        print(f"[{res['decision']}] ({res['top_category']}={res['max_score']:.2f}) -> {text}")

    await db_manager.disconnect()


if __name__ == "__main__":
    asyncio.run(main())
