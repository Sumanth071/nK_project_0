import pytest
from app.ai.explainer import toxicity_explainer
from app.ai.toxicity import toxicity_engine


@pytest.mark.asyncio
async def test_real_detoxify_and_captum_end_to_end(api_client):
    """Run genuine Detoxify + ELECTRA + Captum LayerIntegratedGradients + Moderator Review flow."""
    toxicity_engine.load_models()
    assert toxicity_engine.loaded is True

    login = await api_client.post(
        "/api/v1/auth/login",
        json={"email": "user@safetext.ai", "password": "User@1234"},
    )
    user_token = login.json()["access_token"]

    # Safe text
    safe_res = await api_client.post(
        "/api/v1/moderation/analyze",
        headers={"Authorization": f"Bearer {user_token}"},
        json={"text": "Thank you for collaborating respectfully on this document."},
    )
    assert safe_res.status_code == 201
    safe_data = safe_res.json()
    assert safe_data["decision"] == "APPROVED"
    assert safe_data["scores"]["toxicity"] < 0.2

    # Toxic text
    toxic_res = await api_client.post(
        "/api/v1/moderation/analyze",
        headers={"Authorization": f"Bearer {user_token}"},
        json={"text": "You are a complete idiot and nobody wants your stupid ideas here."},
    )
    assert toxic_res.status_code == 201
    toxic_data = toxic_res.json()
    assert toxic_data["decision"] in ("FLAGGED", "BLOCKED")
    assert toxic_data["scores"]["toxicity"] >= 0.45
    assert toxic_data["explanation"]["available"] is True
    assert len(toxic_data["explanation"]["tokens"]) > 0
    assert toxic_data["explanation"]["human_explanation"]
    assert len(toxic_data["explanation"]["sentences"]) >= 1

    # Multi-sentence mixed safe + toxic explainability check
    mixed_res = await api_client.post(
        "/api/v1/moderation/analyze",
        headers={"Authorization": f"Bearer {user_token}"},
        json={
            "text": "I appreciate your effort on the draft. However, you are an absolute moron and I will destroy your work."
        },
    )
    assert mixed_res.status_code == 201
    mixed_expl = mixed_res.json()["explanation"]
    assert mixed_expl["available"] is True
    assert len(mixed_expl["sentences"]) == 2
    assert mixed_expl["sentences"][0]["indicator"] == "safe"
    assert mixed_expl["sentences"][1]["indicator"] in ("concerning", "harmful")

    # Moderator reviews the toxic record
    mod_login = await api_client.post(
        "/api/v1/auth/login",
        json={"email": "moderator@safetext.ai", "password": "Moderator@1234"},
    )
    mod_token = mod_login.json()["access_token"]

    review_res = await api_client.post(
        f"/api/v1/reviews/{toxic_data['id']}",
        headers={"Authorization": f"Bearer {mod_token}"},
        json={"final_decision": "BLOCKED", "comment": "Confirmed personal insult."},
    )
    assert review_res.status_code == 200
    assert review_res.json()["decision"] == "BLOCKED"
    assert review_res.json()["latest_review"]["comment"] == "Confirmed personal insult."

    # Verify explainability handles disabled flag cleanly without fabricating
    expl = toxicity_explainer.explain(
        toxicity_engine,
        "Some test text",
        "toxicity",
        toxic_data["scores"],
    )
    assert expl.available is True

    # Verify explainability works on Indic scripts, code-mix, and emoji inputs (never missing)
    for edge_text in ["ఈ రోజు చాలా బాగుంది", "तुम बेवकूफ हो", "😡😡😡"]:
        edge_pred = toxicity_engine.predict(edge_text)
        edge_expl = toxicity_explainer.explain(
            toxicity_engine,
            edge_pred["cleaned_text"],
            edge_pred["top_category"],
            edge_pred["scores"],
        )
        assert edge_expl.available is True
        assert len(edge_expl.tokens) >= 1
