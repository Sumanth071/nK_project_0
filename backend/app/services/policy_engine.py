from datetime import datetime, timezone
from typing import Any, Dict, List, Tuple
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.models.schemas import (
    TOXICITY_CATEGORIES,
    DecisionType,
    ReviewStatusType,
    TriggeredRule,
)

DEFAULT_THRESHOLDS: Dict[str, Dict[str, float]] = {
    "toxicity": {"flag_threshold": 0.45, "block_threshold": 0.80},
    "severe_toxicity": {"flag_threshold": 0.25, "block_threshold": 0.55},
    "obscene": {"flag_threshold": 0.45, "block_threshold": 0.80},
    "threat": {"flag_threshold": 0.30, "block_threshold": 0.65},
    "insult": {"flag_threshold": 0.45, "block_threshold": 0.80},
    "identity_hate": {"flag_threshold": 0.30, "block_threshold": 0.65},
}


class PolicyEngine:
    """Centralized, database-driven policy evaluator. No hardcoded decisions in routes or UI."""

    @staticmethod
    async def get_active_policy(db: AsyncIOMotorDatabase) -> dict:
        policy = await db.policy_settings.find_one({"is_active": True})
        if policy:
            return policy
        # Bootstrap default policy v1 if none exists in DB
        now = datetime.now(timezone.utc)
        default_doc = {
            "version": 1,
            "name": "Standard Enterprise Safety Policy",
            "description": "Default balanced thresholds for multi-label toxicity moderation.",
            "is_active": True,
            "thresholds": DEFAULT_THRESHOLDS,
            "auto_rewrite_suggestion": True,
            "updated_by": "system",
            "updated_at": now,
        }
        result = await db.policy_settings.insert_one(default_doc)
        default_doc["_id"] = result.inserted_id
        return default_doc

    @staticmethod
    def evaluate(
        scores: Dict[str, float],
        policy: dict,
    ) -> Tuple[DecisionType, ReviewStatusType, List[TriggeredRule]]:
        thresholds = policy.get("thresholds", DEFAULT_THRESHOLDS)
        triggered_blocks: List[TriggeredRule] = []
        triggered_flags: List[TriggeredRule] = []

        for category in TOXICITY_CATEGORIES:
            score = float(scores.get(category, 0.0))
            cat_cfg = thresholds.get(category, DEFAULT_THRESHOLDS[category])
            flag_t = float(cat_cfg["flag_threshold"])
            block_t = float(cat_cfg["block_threshold"])

            if score >= block_t:
                triggered_blocks.append(
                    TriggeredRule(
                        category=category,
                        score=round(score, 4),
                        threshold=block_t,
                        action="BLOCKED",
                    )
                )
            elif score >= flag_t:
                triggered_flags.append(
                    TriggeredRule(
                        category=category,
                        score=round(score, 4),
                        threshold=flag_t,
                        action="FLAGGED",
                    )
                )

        if triggered_blocks:
            return "BLOCKED", "BLOCKED", triggered_blocks + triggered_flags
        if triggered_flags:
            return "FLAGGED", "PENDING_REVIEW", triggered_flags
        return "APPROVED", "AUTO_APPROVED", []

    @staticmethod
    def serialize_policy(doc: dict) -> Dict[str, Any]:
        return {
            "id": str(doc["_id"]),
            "version": doc["version"],
            "name": doc["name"],
            "description": doc.get("description", ""),
            "is_active": doc.get("is_active", False),
            "thresholds": doc["thresholds"],
            "auto_rewrite_suggestion": doc.get("auto_rewrite_suggestion", True),
            "updated_by": doc.get("updated_by"),
            "updated_at": doc["updated_at"],
        }
