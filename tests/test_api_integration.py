import io
import pytest
from PIL import Image
from app.ai.image_moderator import VisionModerationOutput, image_moderator
from app.ai.language import detect_language
from app.ai.toxicity import toxicity_engine
from app.config import get_settings
from app.models.schemas import ImageRiskRegion, ImageVisualCue


@pytest.mark.asyncio
async def test_auth_rbac_and_policy_workflow(api_client, monkeypatch):
    # 1. Register new user
    reg_res = await api_client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Test User",
            "email": "newuser@example.com",
            "password": "Password@123",
            "preferred_language": "en",
        },
    )
    assert reg_res.status_code == 201
    user_token = reg_res.json()["access_token"]
    assert reg_res.json()["user"]["role"] == "user"

    # 2. Regular user is denied admin & moderator endpoints
    denied_admin = await api_client.get(
        "/api/v1/admin/users", headers={"Authorization": f"Bearer {user_token}"}
    )
    assert denied_admin.status_code == 403

    denied_mod = await api_client.get(
        "/api/v1/reviews/queue", headers={"Authorization": f"Bearer {user_token}"}
    )
    assert denied_mod.status_code == 403

    # 3. Login as seeded Admin
    admin_login = await api_client.post(
        "/api/v1/auth/login",
        json={"email": "admin@safetext.ai", "password": "Admin@1234"},
    )
    assert admin_login.status_code == 200
    admin_token = admin_login.json()["access_token"]

    # 4. Admin can list users, inspect AI settings, and update active policy
    users_res = await api_client.get(
        "/api/v1/admin/users", headers={"Authorization": f"Bearer {admin_token}"}
    )
    assert users_res.status_code == 200
    assert len(users_res.json()) >= 4

    ai_cfg_denied = await api_client.get(
        "/api/v1/admin/ai-settings", headers={"Authorization": f"Bearer {user_token}"}
    )
    assert ai_cfg_denied.status_code == 403

    ai_cfg = await api_client.get(
        "/api/v1/admin/ai-settings", headers={"Authorization": f"Bearer {admin_token}"}
    )
    assert ai_cfg.status_code == 200
    assert "llm_provider" in ai_cfg.json()

    policy_res = await api_client.get(
        "/api/v1/policies/active", headers={"Authorization": f"Bearer {admin_token}"}
    )
    assert policy_res.status_code == 200
    current_thresholds = policy_res.json()["thresholds"]

    update_policy = await api_client.put(
        "/api/v1/policies/active",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={
            "name": "Strict Policy v2",
            "description": "Tighter threat threshold",
            "thresholds": {
                **current_thresholds,
                "threat": {"flag_threshold": 0.25, "block_threshold": 0.55},
            },
            "auto_rewrite_suggestion": True,
        },
    )
    assert update_policy.status_code == 200
    assert update_policy.json()["version"] == 2

    # 5. Unconfigured LLM returns honest unavailable status (never fake rewrite)
    settings = get_settings()
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "")
    monkeypatch.setattr(settings, "OPENAI_API_KEY", "")
    rewrite_res = await api_client.post(
        "/api/v1/moderation/rewrite",
        headers={"Authorization": f"Bearer {user_token}"},
        json={"text": "You are awful"},
    )
    assert rewrite_res.status_code == 200
    assert rewrite_res.json()["available"] is False
    assert "unavailable" in rewrite_res.json()["error"].lower()


@pytest.mark.asyncio
async def test_validation_and_error_handling(api_client):
    # Invalid login
    bad_login = await api_client.post(
        "/api/v1/auth/login",
        json={"email": "admin@safetext.ai", "password": "WrongPassword"},
    )
    assert bad_login.status_code == 401

    # Invalid policy threshold ordering (flag >= block)
    admin_login = await api_client.post(
        "/api/v1/auth/login",
        json={"email": "admin@safetext.ai", "password": "Admin@1234"},
    )
    admin_token = admin_login.json()["access_token"]
    bad_policy = await api_client.put(
        "/api/v1/policies/active",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={
            "name": "Invalid Policy",
            "description": "",
            "thresholds": {
                "toxicity": {"flag_threshold": 0.80, "block_threshold": 0.50},
                "severe_toxicity": {"flag_threshold": 0.25, "block_threshold": 0.55},
                "obscene": {"flag_threshold": 0.45, "block_threshold": 0.80},
                "threat": {"flag_threshold": 0.30, "block_threshold": 0.65},
                "insult": {"flag_threshold": 0.45, "block_threshold": 0.80},
                "identity_hate": {"flag_threshold": 0.30, "block_threshold": 0.65},
            },
            "auto_rewrite_suggestion": True,
        },
    )
    assert bad_policy.status_code == 422


def test_multilingual_language_detection_honesty():
    en = detect_language("Hello team, great work on the release.", "auto", "original")
    assert en.detected_code == "en"
    assert en.model_natively_supported is True

    hinglish = detect_language("Yaar yeh kya bakwas hai bhai", "auto", "original")
    assert hinglish.is_code_mixed is True
    assert hinglish.model_natively_supported is False

    telugu = detect_language("ఈ రోజు చాలా బాగుంది", "auto", "original")
    assert telugu.detected_code == "te"
    assert telugu.model_natively_supported is False


@pytest.mark.asyncio
async def test_image_detection_and_explain_regeneration(api_client, monkeypatch):
    toxicity_engine.load_models()

    login = await api_client.post(
        "/api/v1/auth/login",
        json={"email": "user@safetext.ai", "password": "User@1234"},
    )
    user_token = login.json()["access_token"]

    # 1. Invalid image upload is rejected with 422
    bad_img = await api_client.post(
        "/api/v1/moderation/analyze-image",
        headers={"Authorization": f"Bearer {user_token}"},
        files={"file": ("not_an_image.txt", b"hello world", "text/plain")},
    )
    assert bad_img.status_code == 422

    # 2. Valid PNG image with mocked Vision AI output + real Detoxify/Captum on extracted OCR text
    buf = io.BytesIO()
    Image.new("RGB", (320, 200), color=(90, 40, 140)).save(buf, format="PNG")
    png_bytes = buf.getvalue()

    async def fake_vision_analyze(image, context_text=None):
        return VisionModerationOutput(
            vision_available=True,
            provider="gemini",
            model="gemini-2.5-flash",
            scores={
                "toxicity": 0.72,
                "severe_toxicity": 0.05,
                "obscene": 0.10,
                "threat": 0.02,
                "insult": 0.78,
                "identity_hate": 0.01,
            },
            visual_categories={
                "nsfw_adult": 0.01,
                "graphic_violence": 0.0,
                "hate_symbols": 0.0,
                "harassment_memes": 0.78,
                "weapons_threat": 0.0,
                "safe_content": 0.15,
            },
            extracted_text="You are an absolute idiot",
            visual_summary="Meme image contains an insulting caption targeting an individual.",
            visual_cues=[
                ImageVisualCue(
                    label="Harassment Text Overlay",
                    score=0.82,
                    indicator="harmful",
                    detail="Insulting text overlay detected across top banner.",
                )
            ],
            risk_regions=[
                ImageRiskRegion(
                    label="Text Overlay",
                    indicator="harmful",
                    confidence=0.88,
                    box_2d=[50, 80, 350, 920],
                    reason="Abusive meme caption detected.",
                )
            ],
        )

    monkeypatch.setattr(image_moderator, "analyze", fake_vision_analyze)

    img_res = await api_client.post(
        "/api/v1/moderation/analyze-image",
        headers={"Authorization": f"Bearer {user_token}"},
        files={"file": ("meme.png", png_bytes, "image/png")},
        data={"context_text": "", "include_explanation": "true"},
    )
    assert img_res.status_code == 201
    img_data = img_res.json()
    assert img_data["content_type"] == "image"
    assert img_data["decision"] in ("FLAGGED", "BLOCKED")
    assert img_data["explanation"]["available"] is True
    assert len(img_data["explanation"]["tokens"]) > 0
    assert img_data["image_data"]["width"] == 320
    assert img_data["image_data"]["height"] == 200
    assert img_data["image_data"]["extracted_text"] == "You are an absolute idiot"
    assert len(img_data["image_data"]["risk_regions"]) == 1

    # 3. Verify explain regeneration endpoint works on records created with include_explanation=False
    skipped_res = await api_client.post(
        "/api/v1/moderation/analyze",
        headers={"Authorization": f"Bearer {user_token}"},
        json={"text": "You are completely stupid.", "include_explanation": False},
    )
    assert skipped_res.status_code == 201
    skipped_id = skipped_res.json()["id"]
    assert skipped_res.json()["explanation"]["available"] is False

    regen_res = await api_client.post(
        f"/api/v1/moderation/records/{skipped_id}/explain",
        headers={"Authorization": f"Bearer {user_token}"},
    )
    assert regen_res.status_code == 200
    assert regen_res.json()["explanation"]["available"] is True
    assert len(regen_res.json()["explanation"]["tokens"]) > 0
