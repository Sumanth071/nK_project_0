import pytest
from app.ai.language import detect_language


@pytest.mark.asyncio
async def test_auth_rbac_and_policy_workflow(api_client):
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

    # 4. Admin can list users and update active policy
    users_res = await api_client.get(
        "/api/v1/admin/users", headers={"Authorization": f"Bearer {admin_token}"}
    )
    assert users_res.status_code == 200
    assert len(users_res.json()) >= 4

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
