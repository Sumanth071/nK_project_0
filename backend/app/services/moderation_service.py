from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from bson import ObjectId
from fastapi import HTTPException, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.ai.explainer import toxicity_explainer
from app.ai.image_moderator import image_moderator, validate_and_prepare_image
from app.ai.language import detect_language
from app.ai.toxicity import AIServiceUnavailableError, toxicity_engine
from app.models.schemas import (
    TOXICITY_CATEGORIES,
    AnalyzeRequest,
    ExplanationResult,
    ImageModerationData,
    TokenAttribution,
)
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
        "content_type": record.get("content_type", "text"),
        "original_text": record["original_text"],
        "detected_language": record["detected_language"],
        "scores": scores,
        "max_score": (score_doc or {}).get("max_score", 0.0),
        "top_category": (score_doc or {}).get("top_category", "toxicity"),
        "decision": record["decision"],
        "status": record["status"],
        "triggered_rules": record.get("triggered_rules", []),
        "explanation": explanation,
        "image_data": record.get("image_data"),
        "rewritten_text": record.get("rewritten_text"),
        "rewrite_provider": record.get("rewrite_provider"),
        "ai_coach": record.get("ai_coach"),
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
        "content_type": "text",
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


async def analyze_image_and_persist(
    db: AsyncIOMotorDatabase,
    image_bytes: bytes,
    filename: str,
    context_text: Optional[str],
    include_explanation: bool,
    current_user: dict,
) -> Dict[str, Any]:
    """Run multimodal image moderation, OCR + Detoxify/Captum fusion, policy evaluation, and persist."""
    validated_img = validate_and_prepare_image(image_bytes, filename)
    vision_res = await image_moderator.analyze(validated_img, context_text=context_text)

    cleaned_context = (context_text or "").strip()
    if not vision_res.vision_available and not cleaned_context:
        raise AIServiceUnavailableError(
            vision_res.error or "Image moderation service is currently unavailable."
        )

    # Combine OCR text extracted from image + any optional user caption for Detoxify + Captum analysis
    combined_text_parts = []
    if vision_res.extracted_text:
        combined_text_parts.append(vision_res.extracted_text)
    if cleaned_context:
        combined_text_parts.append(cleaned_context)
    analyzable_text = " ".join(part for part in combined_text_parts if part).strip()

    text_scores: Dict[str, float] = {cat: 0.0 for cat in TOXICITY_CATEGORIES}
    electra_signal: Optional[Dict[str, Any]] = None
    text_explanation: Optional[ExplanationResult] = None
    text_model_ver = ""

    if analyzable_text:
        lang_info = detect_language(
            analyzable_text,
            hint="auto",
            detoxify_model_type=toxicity_engine.model_type,
        )
        try:
            text_pred = toxicity_engine.predict(analyzable_text)
            text_scores = text_pred["scores"]
            electra_signal = text_pred["electra_signal"]
            text_model_ver = text_pred["model_version"]
        except AIServiceUnavailableError:
            if not vision_res.vision_available:
                raise
    else:
        lang_info = detect_language(
            "image visual inspection",
            hint="en",
            detoxify_model_type=toxicity_engine.model_type,
        )
        lang_info.notes = "Visual image content analyzed via multimodal vision inspection (no embedded text detected)."

    # Merge vision scores and Detoxify text scores conservatively via max()
    combined_scores = {
        cat: round(max(float(vision_res.scores.get(cat, 0.0)), float(text_scores.get(cat, 0.0))), 4)
        for cat in TOXICITY_CATEGORIES
    }
    top_category = max(TOXICITY_CATEGORIES, key=lambda cat: combined_scores[cat])
    max_score = combined_scores[top_category]

    policy = await PolicyEngine.get_active_policy(db)
    decision, review_status, triggered_rules = PolicyEngine.evaluate(combined_scores, policy)

    if include_explanation:
        if analyzable_text and toxicity_engine.loaded:
            text_explanation = toxicity_explainer.explain(
                toxicity_engine,
                analyzable_text,
                top_category,
                combined_scores,
            )

        if text_explanation and text_explanation.available:
            summary_prefix = f"{vision_res.visual_summary} " if vision_res.visual_summary else ""
            human_prefix = f"{vision_res.visual_summary} " if vision_res.visual_summary else ""
            explanation = ExplanationResult(
                available=True,
                method=f"multimodal-{text_explanation.method}",
                summary=f"{summary_prefix}{text_explanation.summary or ''}".strip(),
                human_explanation=f"{human_prefix}{text_explanation.human_explanation or text_explanation.summary or ''}".strip(),
                target_category=top_category,
                tokens=text_explanation.tokens,
                influential_words=text_explanation.influential_words,
                sentences=text_explanation.sentences,
            )
        elif vision_res.vision_available:
            cue_tokens = [
                TokenAttribution(word=cue.label, score=cue.score, indicator=cue.indicator)
                for cue in vision_res.visual_cues
            ]
            if not cue_tokens:
                cue_tokens = [
                    TokenAttribution(
                        word="Visual Frame",
                        score=max_score,
                        indicator="harmful" if max_score >= 0.55 else ("concerning" if max_score >= 0.25 else "safe"),
                    )
                ]
            influential = [t.word for t in cue_tokens if t.indicator in ("harmful", "concerning")][:6]
            explanation = ExplanationResult(
                available=True,
                method=f"{vision_res.provider or 'vision'}-visual-xai",
                summary=vision_res.visual_summary or f"Visual risk evaluated for {top_category.replace('_', ' ')} ({max_score * 100:.1f}%).",
                target_category=top_category,
                tokens=cue_tokens,
                influential_words=influential,
            )
        else:
            explanation = ExplanationResult(
                available=False,
                method="vision-unavailable",
                reason=vision_res.error or "Explainability unavailable without vision or text model.",
            )
    else:
        explanation = ExplanationResult(
            available=False,
            method="skipped",
            reason="Explainability skipped by request flag.",
        )

    image_payload = ImageModerationData(
        filename=validated_img.filename,
        mime_type=validated_img.mime_type,
        width=validated_img.width,
        height=validated_img.height,
        size_bytes=validated_img.size_bytes,
        thumbnail_base64=validated_img.thumbnail_base64,
        extracted_text=vision_res.extracted_text,
        context_text=cleaned_context or None,
        visual_categories=vision_res.visual_categories,
        visual_cues=vision_res.visual_cues,
        risk_regions=vision_res.risk_regions,
        visual_summary=vision_res.visual_summary,
        vision_available=vision_res.vision_available,
        vision_provider=vision_res.provider,
        vision_model=vision_res.model,
        vision_error=vision_res.error,
    )

    display_text = (
        analyzable_text
        or f"[Image: {validated_img.filename} ({validated_img.width}x{validated_img.height})]"
    )
    vision_tag = f"{vision_res.provider}-{vision_res.model}" if vision_res.vision_available else "vision-offline"
    model_version = f"{vision_tag} + {text_model_ver}" if text_model_ver else vision_tag

    now = datetime.now(timezone.utc)
    record_doc = {
        "user_id": current_user["id"],
        "content_type": "image",
        "original_text": display_text,
        "detected_language": lang_info.model_dump(),
        "decision": decision,
        "status": review_status,
        "triggered_rules": [rule.model_dump() for rule in triggered_rules],
        "image_data": image_payload.model_dump(),
        "rewritten_text": None,
        "rewrite_provider": None,
        "model_version": model_version,
        "electra_signal": electra_signal,
        "policy_version": policy["version"],
        "created_at": now,
    }
    insert_res = await db.moderation_records.insert_one(record_doc)
    record_doc["_id"] = insert_res.inserted_id
    record_id = str(insert_res.inserted_id)

    score_doc = {
        "record_id": record_id,
        "scores": combined_scores,
        "max_score": max_score,
        "top_category": top_category,
        "explanation": explanation.model_dump(),
        "created_at": now,
    }
    await db.toxicity_scores.insert_one(score_doc)

    await log_audit_event(
        db,
        actor_id=current_user["id"],
        actor_role=current_user["role"],
        action="IMAGE_ANALYZED",
        target_type="moderation_record",
        target_id=record_id,
        metadata={
            "filename": validated_img.filename,
            "decision": decision,
            "top_category": top_category,
            "has_extracted_text": bool(vision_res.extracted_text),
            "policy_version": policy["version"],
        },
    )

    return _build_record_response(record_doc, score_doc, user_name=current_user["full_name"])


async def regenerate_record_explanation(
    db: AsyncIOMotorDatabase,
    record_id: str,
    requester: dict,
) -> Dict[str, Any]:
    """Generate and persist explanation for a record whose explanation was previously missing or skipped."""
    if not ObjectId.is_valid(record_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Moderation record not found")

    record = await db.moderation_records.find_one({"_id": ObjectId(record_id)})
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Moderation record not found")

    if requester["role"] == "user" and record["user_id"] != requester["id"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to access this moderation record.",
        )

    score_doc = await db.toxicity_scores.find_one({"record_id": record_id})
    scores = (score_doc or {}).get("scores", {})
    top_category = (score_doc or {}).get("top_category", "toxicity")

    if record.get("content_type") == "image":
        img_data = record.get("image_data") or {}
        text_for_xai = " ".join(
            p for p in [img_data.get("extracted_text", ""), img_data.get("context_text", "")] if p
        ).strip()
        if text_for_xai and toxicity_engine.loaded:
            explanation = toxicity_explainer.explain(toxicity_engine, text_for_xai, top_category, scores)
        else:
            cues = img_data.get("visual_cues") or []
            tokens = [
                TokenAttribution(
                    word=c.get("label", "Visual Signal"),
                    score=float(c.get("score", 0.0)),
                    indicator=c.get("indicator", "safe"),
                )
                for c in cues
            ]
            if not tokens:
                max_s = (score_doc or {}).get("max_score", 0.0)
                tokens = [
                    TokenAttribution(
                        word="Visual Frame",
                        score=max_s,
                        indicator="harmful" if max_s >= 0.55 else ("concerning" if max_s >= 0.25 else "safe"),
                    )
                ]
            explanation = ExplanationResult(
                available=True,
                method=f"{img_data.get('vision_provider') or 'vision'}-visual-xai",
                summary=img_data.get("visual_summary") or "Visual safety explanation generated.",
                target_category=top_category,
                tokens=tokens,
                influential_words=[t.word for t in tokens if t.indicator in ("harmful", "concerning")][:6],
            )
    else:
        explanation = toxicity_explainer.explain(
            toxicity_engine,
            record["original_text"],
            top_category,
            scores,
        )

    if score_doc:
        await db.toxicity_scores.update_one(
            {"record_id": record_id},
            {"$set": {"explanation": explanation.model_dump()}},
        )

    return await fetch_record_detail(db, record_id, requester)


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
