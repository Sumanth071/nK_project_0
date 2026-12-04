from app.services.policy_engine import DEFAULT_THRESHOLDS, PolicyEngine


def test_policy_approves_low_scores():
    policy = {"version": 1, "thresholds": DEFAULT_THRESHOLDS}
    scores = {
        "toxicity": 0.05,
        "severe_toxicity": 0.01,
        "obscene": 0.02,
        "threat": 0.01,
        "insult": 0.03,
        "identity_hate": 0.01,
    }
    decision, status, rules = PolicyEngine.evaluate(scores, policy)
    assert decision == "APPROVED"
    assert status == "AUTO_APPROVED"
    assert rules == []


def test_policy_flags_medium_scores():
    policy = {"version": 1, "thresholds": DEFAULT_THRESHOLDS}
    scores = {
        "toxicity": 0.62,
        "severe_toxicity": 0.05,
        "obscene": 0.12,
        "threat": 0.04,
        "insult": 0.50,
        "identity_hate": 0.02,
    }
    decision, status, rules = PolicyEngine.evaluate(scores, policy)
    assert decision == "FLAGGED"
    assert status == "PENDING_REVIEW"
    assert len(rules) == 2
    assert all(r.action == "FLAGGED" for r in rules)


def test_policy_blocks_high_scores():
    policy = {"version": 2, "thresholds": DEFAULT_THRESHOLDS}
    scores = {
        "toxicity": 0.91,
        "severe_toxicity": 0.30,
        "obscene": 0.60,
        "threat": 0.72,
        "insult": 0.85,
        "identity_hate": 0.05,
    }
    decision, status, rules = PolicyEngine.evaluate(scores, policy)
    assert decision == "BLOCKED"
    assert status == "BLOCKED"
    assert any(r.action == "BLOCKED" for r in rules)
