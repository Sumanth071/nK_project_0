# SafeText AI: A Multimodal Explainable Artificial Intelligence Framework for Context-Aware Content Moderation and Dynamic Policy Governance

*IEEE-Style Research Paper — Verified Against Deployed Implementation*

---

## Abstract

The proliferation of user-generated content across digital platforms demands automated moderation systems that are accurate, transparent, configurable, and multimodal. Conventional toxicity classifiers frequently operate as opaque black boxes with hardcoded thresholds, unimodal text-only pipelines, and rejection-only workflows that offer no constructive feedback to users. This paper presents **SafeText AI**, a full-stack multimodal Explainable Artificial Intelligence (XAI) content moderation and policy governance platform. For textual analysis, SafeText AI combines six-label toxicity classification via **Detoxify** (`toxicity`, `severe_toxicity`, `obscene`, `threat`, `insult`, `identity_hate`), auxiliary contextual representation verification using **ELECTRA** (`google/electra-small-discriminator`), script and code-mix detection (`en`, `hi`, `te`, `hi-Latn`, `te-Latn`) with explicit model-coverage reporting, and a hybrid **`captum-lig-causal`** explainability pipeline that integrates pre-sigmoid **Captum Layer Integrated Gradients** with **Leave-One-Out (LOO)** causal occlusion and automatic perturbation fallback for non-Latin scripts and emojis. For visual inputs, SafeText AI pairs Vision-LLM safety evaluation (6 visual dimensions plus normalized `[0, 1000]` bounding-box risk regions) and OCR text extraction with Detoxify + Captum XAI through conservative element-wise maximum fusion. A centralized, versioned MongoDB **Policy Engine** decouples model probabilities from `APPROVED`, `FLAGGED`, and `BLOCKED` enforcement decisions, while human-in-the-loop moderator overrides, immutable audit logs, AI-human agreement tracking, and Generative AI **Respectful Rewriting** and **Communication Coaching** close the governance loop. Implemented with React 18, FastAPI, PyTorch/Transformers, MongoDB, and reusable Python/JavaScript SDKs, SafeText AI passes 8/8 automated unit, API integration, and real-AI tests (`pytest`, 100%), compiles a 2,253-module production bundle in `9.86 s`, and achieves a measured CPU mean classification latency of `86.26 ms` (`1,572.10 ms` end-to-end with causal XAI) and `100%` explanation availability across eight qualitative test cases.

**Index Terms**—Content moderation, explainable artificial intelligence, multimodal learning, toxicity detection, Layer Integrated Gradients, human-in-the-loop governance, policy engine, constructive detoxification.

---

## I. INTRODUCTION

Digital platforms, enterprise collaboration tools, and online communities process massive volumes of heterogeneous user-generated content spanning plain text, code-mixed messages, screenshots, and memes. Automated moderation is essential for mitigating harassment, threats, hate speech, and obscene content at scale. However, widely deployed moderation architectures exhibit five persistent structural limitations:

1. **Opaque Scoring ("Black-Box" Decisions):** Standard classifiers emit aggregate probabilities or binary flags without revealing which tokens, sentences, or visual regions drove the prediction.
2. **Hardcoded Enforcement Logic:** Embedding static probability cutoffs inside application routes prevents administrators from adapting moderation strictness to evolving community norms without redeploying models.
3. **Unimodal Blind Spots:** Text-only filters fail when abusive content is embedded inside memes, screenshots, or visual scenes, and vision-only filters lack granular token-level interpretability for embedded text.
4. **Punitive Rejection Without Guidance:** Blocking or deleting content without explaining why or proposing a respectful alternative creates user friction rather than encouraging healthier communication.
5. **Unreported Multilingual Coverage Gaps:** English-trained toxicity models exhibit severe false negatives on Indic scripts and Romanized code-mixed text (e.g., Hinglish, Tenglish), yet rarely surface model-support boundaries to human moderators.

To address these gaps, we design, implement, and verify **SafeText AI**, a four-tier Explainable AI content moderation and governance platform. Rather than claiming a new transformer pretraining objective, SafeText AI contributes an integrated, auditable engineering architecture that separates ML inference, causal/gradient explainability, database-driven policy enforcement, multimodal Vision+OCR fusion, human review, and constructive Generative AI intervention.

### A. Key Contributions

- **Hybrid Causal-Gradient XAI (`captum-lig-causal`):** Combines pre-sigmoid Captum Layer Integrated Gradients (`n_steps=20`) with batched Leave-One-Out (LOO) probability-drop calibration, neutral function-word dampening, sentence-level risk attribution, and automatic perturbation fallback when `[UNK]` tokens appear (e.g., Devanagari, Telugu, emojis).
- **Strict Explainability Integrity:** Enforces a non-fabrication rule: if attribution fails or is disabled, the API returns `available=false` with an explicit diagnostic reason rather than synthetic highlights.
- **Multimodal Vision + OCR Conservative Fusion:** Integrates Vision-LLM analysis (6 visual dimensions + `[ymin, xmin, ymax, xmax]` normalized risk boxes) with OCR extraction fed back into Detoxify + Captum via element-wise `max()` probability fusion.
- **Decoupled Versioned Policy Engine:** Evaluates six-category scores against MongoDB-persisted `flag_threshold` and `block_threshold` rules with full rule-trigger provenance and version history.
- **Human-in-the-Loop Governance & Constructive GenAI:** Pairs moderator review queues, overrides, immutable `audit_logs`, and `model_feedback` agreement tracking with server-side Gemini/OpenAI **Respectful Rewriting** and structured **AI Communication Coaching**.
- **Drop-In Client SDKs & Empirical Verification:** Provides reusable Python and JavaScript `SafeTextClient` SDKs, a live Client Simulator, 8/8 passing `pytest` tests, and real CPU inference/XAI latency benchmarks.

---

## II. RELATED WORK

### A. Automated Toxicity Classification

Cloud services such as Jigsaw's Perspective API provide multi-attribute toxicity scoring, while open-source transformer checkpoints such as **Detoxify** (built on BERT/RoBERTa/XLM-R architectures) predict six standard labels: `toxicity`, `severe_toxicity`, `obscene`, `threat`, `insult`, and `identity_hate`. While effective as probability estimators, standalone classifiers neither govern organizational policy thresholds nor explain token-level or visual triggers.

### B. Explainable Artificial Intelligence (XAI)

Sundararajan et al. [1] introduced **Integrated Gradients (IG)** to satisfy sensitivity and implementation invariance axioms, and Lundberg and Lee [2] unified additive feature attributions via **SHAP**. In PyTorch/Captum, **Layer Integrated Gradients (LIG)** attributes predictions to transformer embedding layers. However, raw transformer gradient attributions suffer from *sigmoid saturation* on high-confidence toxic inputs and *gradient bleed* onto stopwords. SafeText AI mitigates both by computing LIG on pre-sigmoid logits and calibrating word scores with causal Leave-One-Out perturbation.

### C. Multimodal Hateful Meme & Image Moderation

Kiela et al. [3] demonstrated in the Hateful Memes Challenge that visual cues and overlaid text interact non-linearly, causing unimodal text-only or image-only classifiers to fail. SafeText AI operationalizes multimodal fusion by coupling Vision-LLM scene/symbol scoring and OCR extraction with downstream Detoxify + Captum analysis.

### D. Contextual Representation & Constructive Detoxification

Clark et al. [4] proposed **ELECTRA** using replaced-token detection for sample-efficient contextual encoding. Hallinan et al. [5] introduced **MaRCo**, framing text detoxification as semantic-preserving revision rather than silent censorship. SafeText AI incorporates `google/electra-small-discriminator` as an auxiliary contextual signal (`embedding_l2_norm` and token verification) and leverages server-side Generative LLMs (Gemini / OpenAI) for respectful rewriting and intent-aware coaching.

### E. References

[1] M. Sundararajan, A. Taly, and Q. Yan, "Axiomatic Attribution for Deep Networks," in *Proc. 34th Int. Conf. Machine Learning (ICML)*, 2017, pp. 3319–3328.  
[2] S. M. Lundberg and S.-I. Lee, "A Unified Approach to Interpreting Model Predictions," in *Advances in Neural Information Processing Systems (NeurIPS)*, vol. 30, 2017.  
[3] D. Kiela et al., "The Hateful Memes Challenge: Detecting Hate Speech in Multimodal Memes," in *Advances in Neural Information Processing Systems (NeurIPS)*, vol. 33, 2020.  
[4] K. Clark, M.-T. Luong, Q. V. Le, and C. D. Manning, "ELECTRA: Pre-training Text Encoders as Discriminators Rather Than Generators," in *Proc. Int. Conf. Learning Representations (ICLR)*, 2020.  
[5] S. Hallinan, A. Liu, Y. Choi, and M. Sap, "Detoxifying Text with MaRCo: Controllable Revision with Experts and Anti-Experts," in *Proc. 61st Annu. Meeting Assoc. Comput. Linguist. (ACL)*, 2023.  
[6] A. Vaswani et al., "Attention Is All You Need," in *Advances in Neural Information Processing Systems (NeurIPS)*, vol. 30, 2017.  
[7] T. Wolf et al., "Transformers: State-of-the-Art Natural Language Processing," in *Proc. EMNLP: System Demonstrations*, 2020, pp. 38–45.  
[8] J. Devlin, M.-W. Chang, K. Lee, and K. Toutanova, "BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding," in *Proc. NAACL-HLT*, 2019, pp. 4171–4186.

---

## III. SYSTEM ARCHITECTURE

SafeText AI employs a decoupled four-tier architecture separating presentation, API orchestration, hybrid AI/XAI inference, and persistent governance storage (Fig. 1).

```text
+-------------------------------------------------------------------------+
| 1. PRESENTATION & EXTERNAL INTEGRATION LAYER                            |
| React 18 + Vite + Tailwind CSS + Recharts (15 RBAC Routes)              |
| Python SDK (client/safetext_client.py) | JS SDK (client/safetextClient.js)|
+------------------------------------+------------------------------------+
                                     | REST JSON / Multipart (/api/v1)
                                     v
+-------------------------------------------------------------------------+
| 2. BACKEND API & ORCHESTRATION LAYER (Python 3.11 / FastAPI / Pydantic) |
| JWT (HS256) + bcrypt RBAC (user, moderator, admin) | Audit Logger       |
| Policy Engine | Review Queue Service | Async Motor Driver               |
+------------------------------------+------------------------------------+
                                     |
                                     v
+-------------------------------------------------------------------------+
| 3. HYBRID AI, XAI & GENERATIVE LAYER                                    |
| - Text Scoring: Detoxify (6 labels) + ELECTRA contextual verification   |
| - Language/Script: EN, HI (Devanagari), TE (Telugu), Hinglish, Tenglish |
| - XAI: Captum LIG (pre-sigmoid) + LOO Causal Calibration + SHAP/Occ.    |
| - Vision: Pillow + Gemini/OpenAI Vision (6 visual dims + box_2d + OCR)  |
| - Constructive AI: Respectful Rewriter + Structured AI Coach            |
+------------------------------------+------------------------------------+
                                     |
                                     v
+-------------------------------------------------------------------------+
| 4. PERSISTENT DATA & POLICY GOVERNANCE (MongoDB — 7 Collections)        |
| users | moderation_records | toxicity_scores | policy_settings          |
| moderator_reviews | audit_logs | model_feedback                         |
+-------------------------------------------------------------------------+
```
*Fig. 1. Four-tier system architecture of SafeText AI.*

### A. Presentation & SDK Integration Layer

Built with React 18, Vite, Tailwind CSS, Recharts, Lucide Icons, and Axios across **15 protected and public routes** (`Landing`, `Login`, `Register`, `UserDashboard`, `TextAnalysis`, `ClientSimulator`, `AnalysisResults`, `ModerationHistory`, `ProfileSettings`, `ModeratorDashboard`, `ReviewDetails`, `AdminDashboard`, `UserManagement`, `PolicyConfiguration`, and `Analytics`). Reusable Python (`SafeTextClient` over `httpx`) and JavaScript (`SafeTextClient` over `fetch`) SDKs enable external applications to perform pre-publication interception before content reaches public feeds.

### B. Backend API & Persistence Layer

FastAPI orchestrates async MongoDB persistence via `motor` across **7 collections**:
- `users`: credentials (`bcrypt` hashes), RBAC role (`user`, `moderator`, `admin`), active status, language preference.
- `moderation_records`: cleaned content, `content_type` (`text` or `image`), `detected_language`, `decision`, `status`, `triggered_rules`, `image_data`, `rewritten_text`, `ai_coach`, `electra_signal`, `model_version`, and `policy_version`.
- `toxicity_scores`: 6-category score dictionary, `max_score`, `top_category`, and serialized `ExplanationResult` payload.
- `policy_settings`: versioned threshold documents (`is_active`).
- `moderator_reviews`: human override decisions, comments, moderator IDs, and timestamps.
- `audit_logs`: event trail for authentication, text/image analyses, rewrites, reviews, policy updates, and role changes.
- `model_feedback`: paired `(predicted_decision, human_decision)` records used to compute live AI-human agreement rates.

---

## IV. PROPOSED METHODOLOGY

### A. Multi-Label Toxicity Scoring & Auxiliary ELECTRA Verification

Given whitespace-normalized input text $X$, Detoxify outputs a 6-dimensional probability vector:

$$P(X) = [p_1, p_2, p_3, p_4, p_5, p_6] \in [0, 1]^6$$

corresponding to `toxicity`, `severe_toxicity`, `obscene`, `threat`, `insult`, and `identity_hate` (normalizing `identity_attack` keys across checkpoints). The dominant risk is $P_{\max}(X) = \max_i p_i$ with category $C_{\text{top}} = \arg\max_i p_i$. Simultaneously, `google/electra-small-discriminator` encodes $X$ without gradients to extract token count and the `[CLS]` representation L2 norm $\|h_{\text{[CLS]}}\|_2$ (`electra_signal`) as a contextual representation health indicator.

### B. Script & Code-Mixed Language Awareness

Before scoring, `detect_language` evaluates Unicode script ranges (Devanagari `U+0900–U+097F`, Telugu `U+0C00–U+0C7F`, Latin) alongside curated Romanized Hindi (`ROMANIZED_HI_MARKERS`, e.g., *yaar, bakwas, bewakoof*) and Telugu (`ROMANIZED_TE_MARKERS`, e.g., *nuvvu, emiti, chala*) token sets to classify inputs as `en`, `hi`, `te`, `hi-en`, `te-en`, `hi-Latn` (Hinglish), or `te-Latn` (Tenglish). Crucially, it sets `model_natively_supported` based on the active Detoxify checkpoint (`original` supports `en` only; `multilingual` supports `{en, fr, es, it, pt, tr, ru}`), explicitly flagging non-supported Indic and code-mixed inputs for human review.

### C. Pre-Sigmoid Layer Integrated Gradients & Causal LOO Calibration

To explain why $C_{\text{top}}$ was triggered, **Captum Layer Integrated Gradients** attributes the **pre-sigmoid logit** $F_c(X)$—rather than the saturated post-sigmoid probability—to the transformer embedding layer $E(X)$ against a PAD-token baseline $E_0$:

$$IG_j(X) = (E_j - E_{0j}) \times \int_0^1 \frac{\partial F_c(E_0 + \alpha(E - E_0))}{\partial E_j}\,d\alpha$$

approximated with `n_steps = 20` and `internal_batch_size = 10`. Subword tokens are merged back into whole words. If the tokenizer emits any `[UNK]` token (common for Devanagari, Telugu, or emojis on English vocabularies), the pipeline automatically switches to **batched Leave-One-Out (LOO) perturbation occlusion** (`_explain_with_perturbation`).

For sequences up to 45 words, each word $w_k$ is additionally evaluated by causal LOO probability drop:

$$s_{\text{LOO}}(w_k) = P_c(X) - P_c(X \setminus \{w_k\})$$

Normalized LIG ($\hat{s}_{\text{LIG}}$) and LOO ($\hat{s}_{\text{LOO}}$) scores are calibrated into `captum-lig-causal` attribution $a(w_k)$:

$$a(w_k) = \begin{cases} \min(0,\, 0.2\,\hat{s}_{\text{LIG}}(w_k)), & w_k \in S \land s_{\text{LOO}}(w_k) < 0.04 \\ 0.60\,\max(0,\hat{s}_{\text{LOO}}) + 0.40\,\max(0,\hat{s}_{\text{LIG}}), & P_c(X) \ge 0.15 \land s_{\text{LOO}} > 0.01 \\ 0.25\,\hat{s}_{\text{LIG}}(w_k), & P_c(X) \ge 0.15 \land s_{\text{LOO}} \le 0 \land \hat{s}_{\text{LIG}} > 0 \\ 0.50\,\hat{s}_{\text{LIG}}(w_k) + 0.50\,\hat{s}_{\text{LOO}}(w_k), & \text{otherwise} \end{cases}$$

where $S$ is the set of neutral grammatical function words (`NEUTRAL_FUNCTION_WORDS`). After scaling relative to category confidence $P_c(X)$ (capping stopwords at `0.08`), tokens are mapped to UI risk tiers: `harmful` ($\ge 0.32$), `concerning` ($[0.12, 0.32)$), and `safe` ($< 0.12$). Sentence-level attribution and natural-language `human_explanation` summaries are then synthesized.

### D. Multimodal Vision + OCR Conservative Fusion

Uploaded images (`JPEG`, `PNG`, `WEBP`, `GIF`, $\le 10\text{ MB}$) are validated with Pillow and evaluated by Gemini or OpenAI Vision across six visual categories (`nsfw_adult`, `graphic_violence`, `hate_symbols`, `harassment_memes`, `weapons_threat`, `safe_content`), six toxicity dimensions $V_V$, visual cues, normalized bounding-box `risk_regions` (`box_2d = [ymin, xmin, ymax, xmax]`, $0\text{–}1000$), and OCR `extracted_text`. Extracted OCR text (concatenated with any optional user caption) is scored by Detoxify ($V_T$) and explained by Captum. The deployed fusion rule combines visual and textual toxicity conservatively via **element-wise maximum**:

$$P_{\text{fusion}, i} = \max\bigl(V_{V, i},\; V_{T, i}\bigr), \quad i \in \{1,\dots,6\}$$

This ensures that either a toxic visual scene (e.g., graphic violence without text) or a toxic text overlay on an innocuous background independently triggers moderation enforcement.

### E. Centralized Versioned Policy Engine

For each category $i$, the active `policy_settings` document specifies $0.05 \le F_i < B_i \le 0.99$ (`flag_threshold`, `block_threshold`). Category action is `BLOCKED` if $p_i \ge B_i$, `FLAGGED` if $F_i \le p_i < B_i$, and `APPROVED` if $p_i < F_i$. Overall record decision is the maximum severity (`APPROVED < FLAGGED < BLOCKED`), routing `FLAGGED` items to `PENDING_REVIEW`.

### F. Human-in-the-Loop & Generative Constructive Intervention

Moderators inspect flagged/blocked records with full XAI highlights, bounding boxes, and triggered rules, recording overrides in `moderator_reviews` and agreement pairs $(D_{\text{AI}}, D_H)$ in `model_feedback`:

$$\text{Agreement} = \frac{1}{N}\sum_{j=1}^{N}\mathbb{I}(D_{\text{AI},j} = D_{H,j}) \times 100\%$$

For flagged or blocked items, server-side Gemini/OpenAI services provide (1) **Respectful Rewriting** (preserving semantic intent while removing hostility, with Gemini moderation safety filters set to `BLOCK_NONE` so toxic inputs can be safely detoxified rather than refused) and (2) an **AI Communication Coach** outputting structured `intent_analysis`, `tone_nuance`, `constructive_tip`, and `suggested_rewrite`.

---

## V. IMPLEMENTATION DETAILS

### A. Verified Technology Stack

| Layer | Implemented Technologies |
|---|---|
| Frontend | React 18.3, Vite 5.4, Tailwind CSS 3.4, React Router v6, Recharts 2.13, Lucide Icons, Axios |
| Backend | Python 3.11.16, FastAPI 0.115+, Pydantic v2, Uvicorn, Motor 3.6+ |
| Security & Auth | JWT (`python-jose`, HS256), `bcrypt` password hashing, RBAC (`user`, `moderator`, `admin`) |
| Text AI & XAI | Detoxify 0.5.2, PyTorch 2.4–2.5, Hugging Face Transformers (`google/electra-small-discriminator`), Captum 0.7+, SHAP 0.46+ |
| Multimodal & GenAI | Pillow 10+, `google-genai` (`gemini-2.5-flash`), `openai` (`gpt-4o-mini`) |
| Testing | `pytest` 9.2, `pytest-asyncio`, `httpx`, `mongomock-motor` |

### B. Verified FastAPI REST Endpoints (`/api/v1`)

| Functional Area | Verified Endpoints | Access Control |
|---|---|---|
| System | `GET /health`, `GET /docs` | Public |
| Authentication | `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me`, `PATCH /api/v1/auth/me`, `POST /api/v1/auth/change-password` | Public / Authenticated |
| Text & Image Moderation | `POST /api/v1/moderation/analyze`, `POST /api/v1/moderation/analyze-image`, `POST /api/v1/moderation/predict`, `POST /api/v1/moderation/explain`, `POST /api/v1/moderation/records/{record_id}/explain` | Authenticated |
| Constructive GenAI | `POST /api/v1/moderation/rewrite`, `POST /api/v1/moderation/records/{record_id}/ai-coach` | Authenticated |
| History & Dashboard | `GET /api/v1/moderation/history`, `GET /api/v1/moderation/dashboard-summary`, `GET /api/v1/moderation/records/{record_id}` | Owner / Mod / Admin |
| Human Review | `GET /api/v1/reviews/queue`, `GET /api/v1/reviews/{record_id}/history`, `POST /api/v1/reviews/{record_id}` | `moderator`, `admin` |
| Policy Engine | `GET /api/v1/policies/active`, `GET /api/v1/policies`, `PUT /api/v1/policies/active` | Auth (`active`), Mod/Admin (`list`), Admin (`PUT`) |
| Admin & Diagnostics | `GET /api/v1/admin/users`, `PATCH /api/v1/admin/users/{user_id}`, `GET /api/v1/admin/audit-logs`, `GET /api/v1/admin/analytics`, `GET/PUT /api/v1/admin/ai-settings`, `POST /api/v1/admin/ai-settings/test`, `POST /api/v1/admin/seed-demo` | `admin` |

---

## VI. EXPERIMENTAL VERIFICATION & MEASURED RESULTS

### A. Automated Verification Suite (`pytest` & Production Build)

All implemented verification suites were executed directly against the repository codebase on Windows (Python 3.11.16, CPU inference, `mongomock-motor` async MongoDB simulation):

- **Backend Test Suite (`pytest tests -v`):** **8 / 8 tests PASSED (100%)** in `130.90 s`:
  - `test_real_detoxify_and_captum_end_to_end` (real Detoxify + ELECTRA + Captum LIG + multi-sentence XAI + moderator override + Telugu/Hindi/emoji fallback) — **PASSED**
  - `test_auth_rbac_and_policy_workflow` (registration, 403 RBAC enforcement, policy v2 versioning, honest `available=false` rewrite check) — **PASSED**
  - `test_validation_and_error_handling` (401 invalid credentials, 422 `flag >= block` rejection) — **PASSED**
  - `test_multilingual_language_detection_honesty` (English vs. Hinglish vs. Telugu `model_natively_supported` verification) — **PASSED**
  - `test_image_detection_and_explain_regeneration` (422 invalid upload rejection, mocked Vision + real Detoxify/Captum OCR fusion, `/explain` regeneration) — **PASSED**
  - `test_policy_approves_low_scores`, `test_policy_flags_medium_scores`, `test_policy_blocks_high_scores` — **3/3 PASSED**
- **Frontend Production Build (`npm --prefix frontend run build`):** **PASSED** — Vite v5.4.21 transformed **2,253 modules** in `9.86 s` (`dist/assets/index-CC7ckDcU.js`: `817.49 kB`, gzip `227.45 kB`).

### B. Measured CPU Inference & XAI Latency Benchmark

We benchmarked the live `ToxicityEngine` (`detoxify-original` + `google/electra-small-discriminator`), `PolicyEngine` (v1 default thresholds), and `ToxicityExplainer` on CPU across eight representative inputs covering safe praise, constructive disagreement, harsh insults, threats, multi-sentence mixed toxicity, Romanized Hinglish, Hindi (Devanagari), and Telugu script.

| Test Case | Lang Code | Native Support | Top Score | Decision | XAI Method | Top Attributed Tokens | Pred (ms) | XAI (ms) | Total (ms) |
|---|---|---:|---:|---|---|---|---:|---:|---:|
| Safe Praise | `en` | Yes | `0.0007` | `APPROVED` | `captum-lig-causal` | `—` | 68.93 | 1801.94 | 1871.07 |
| Constructive Disagreement | `en` | Yes | `0.0005` | `APPROVED` | `captum-lig-causal` | `—` | 69.61 | 1281.31 | 1350.98 |
| Harsh Insult | `en` | Yes | `0.9844` | `BLOCKED` | `captum-lig-causal` | `stupid, useless., garbage` | 121.55 | 1405.80 | 1527.46 |
| Direct Threat | `en` | Yes | `0.7394` | `FLAGGED` | `captum-lig-causal` | `destroy` | 71.03 | 1307.89 | 1379.01 |
| Mixed Multi-Sentence | `en` | Yes | `0.8719` | `BLOCKED` | `captum-lig-causal` | `moron, destroy` | 112.92 | 2399.53 | 2512.54 |
| Hinglish Code-Mix | `hi-Latn` | **No** | `0.0732` | `APPROVED` | `captum-lig-causal` | `slow` | 132.91 | 2145.13 | 2278.10 |
| Hindi (Devanagari) | `hi` | **No** | `0.0007` | `APPROVED` | `captum-perturbation-occlusion` | `—` | 61.79 | 790.31 | 852.13 |
| Telugu Script | `te` | **No** | `0.0253` | `APPROVED` | `captum-perturbation-occlusion` | `—` | 51.33 | 754.13 | 805.50 |

### C. Aggregate Performance Summary & Analysis

| Measured Metric (CPU, $N=8$ representative inputs) | Classification (`predict`) | Explainability (`explain`) | End-to-End Pipeline |
|---|---:|---:|---:|
| **Mean Latency (ms)** | `86.26` | `1,485.76` | `1,572.10` |
| **Median Latency (ms)** | `70.32` | `1,356.85` | `1,453.24` |
| **Min – Max Range (ms)** | `51.33 – 132.91` | `754.13 – 2,399.53` | `805.50 – 2,512.54` |
| **XAI Availability Rate** | — | `100% (8/8)` | `100% (8/8)` |
| **Automated Test Pass Rate (`pytest`)** | — | — | `100% (8/8 tests)` |

Three empirical observations emerge directly from these measurements:
1. **Low-Overhead Scoring vs. XAI Cost:** Raw Detoxify + ELECTRA classification averages **`86.26 ms`** on CPU, making synchronous pre-publish scoring feasible even without GPU acceleration, whereas 20-step Captum LIG + LOO calibration accounts for ~94% of end-to-end latency (`1,485.76 ms` mean). SafeText AI supports `include_explanation=false` with asynchronous/on-demand regeneration (`POST /api/v1/moderation/records/{id}/explain`) to preserve low-latency posting paths.
2. **Automatic `[UNK]` Fallback Reliability:** On Hindi Devanagari and Telugu inputs, `[UNK]` tokens triggered an immediate fallback to `captum-perturbation-occlusion`, preserving **100% explanation availability** without crashing or fabricating highlights.
3. **Empirical Proof of Multilingual Coverage Gap:** The Hinglish insult (*"Yaar yeh kya bakwas update hai..."*) and Hindi insult (*"तुम बेवकूफ हो"*) scored only `0.0732` and `0.0007` on `detoxify-original`, confirming that English-only checkpoints miss non-English hostility and validating SafeText AI's explicit `model_natively_supported=false` moderator warning.

### D. External Dataset Benchmark & Ablation Plan (Unmeasured Scope)

Large-scale corpus accuracy metrics (Precision, Recall, Macro F1, Macro ROC-AUC) require labeled benchmark evaluation on Jigsaw Toxic Comment Classification, Civil Comments (identity-bias slices), Hateful Memes (multimodal fusion), and annotated Hindi/Telugu/Hinglish datasets; those corpus-level numbers are intentionally not extrapolated here.

#### Qualitative System Test Scenarios (`TC-01` to `TC-14`)

| Test | Input / Action | Verified / Expected System Behavior |
|---|---|---|
| TC-01 | Safe praise text | Low toxicity scores and `APPROVED` under active policy |
| TC-02 | Mildly offensive text | Category attribution and `FLAGGED` to `PENDING_REVIEW` |
| TC-03 | Threatening text | Elevated score and policy-driven `BLOCKED` outcome |
| TC-04 | Hindi (Devanagari) | `hi` script tagged; automatic `captum-perturbation-occlusion` fallback |
| TC-05 | Telugu script | `te` script tagged; `model_natively_supported=false` |
| TC-06 | Romanized Hinglish/Tenglish | Code-mixed detection and transparent coverage warning |
| TC-07 | Harmful meme image | Vision 6-dim + OCR + Detoxify/Captum `max()` fusion |
| TC-08 | Harmless image | Safe visual classification; `APPROVED` |
| TC-09 | Image with offensive OCR | OCR extracted and attributed at token level |
| TC-10 | Disabled / failed XAI | Explicit `available=false` with diagnostic reason |
| TC-11 | Moderator override | Human decision, `audit_logs`, and `model_feedback` recorded |
| TC-12 | Policy modification | Strict ordering ($F_i < B_i$) validated; new policy version activated |
| TC-13 | Respectful rewrite | Structured intent-preserving rewrite or honest unavailable notice |
| TC-14 | Unauthorized admin call | HTTP `403 Forbidden` returned for non-admin tokens |

#### Planned Ablation Study Configurations

| Configuration | Components | Evaluation Objective |
|---|---|---|
| A | Detoxify only | Multi-label text classification baseline |
| B | Detoxify + `captum-lig-causal` | Explanation availability, faithfulness, and latency |
| C | Detoxify + auxiliary ELECTRA | Contextual signal verification |
| D | Vision LLM only | Visual moderation baseline |
| E | Vision + OCR + Detoxify | Conservative `max()` multimodal fusion gain |
| F | Full SafeText AI framework | End-to-end governance and AI-human agreement |

---

## VII. ETHICAL CONSIDERATIONS, LIMITATIONS & FUTURE WORK

1. **Multilingual & Code-Mixed Coverage:** As demonstrated empirically in Section VI.B, English-calibrated models under-detect Indic and Romanized code-mixed hostility. Production deployments for Indic communities should pair `DETOXIFY_MODEL_TYPE=multilingual` or Indic-pretrained classifiers with human-review routing whenever `model_natively_supported=false`.
2. **External Vision/LLM Dependencies:** Multimodal vision, OCR, respectful rewriting, and coaching depend on external APIs (Gemini/OpenAI), introducing network latency, rate limits, and data-governance considerations. SafeText AI enforces explicit `available=false` error reporting and strict privacy boundaries when keys are unconfigured.
3. **Attribution Faithfulness vs. Causality:** Integrated Gradients and LOO measure model sensitivity, not human intent or legal culpability. Human moderator review remains essential for ambiguous or sarcastic cases.
4. **Future Work:** Integrating `model_feedback` disagreement mining for active learning and threshold calibration, benchmarking `DETOXIFY_MODEL_TYPE=multilingual` and Indic transformers on annotated Hinglish/Tenglish corpora, and moving XAI execution to background worker queues for sub-100 ms synchronous moderation responses.

---

## VIII. CONCLUSION

SafeText AI demonstrates an end-to-end, architecturally decoupled approach to transparent and constructive content moderation. By combining six-label Detoxify scoring, auxiliary ELECTRA contextual verification, pre-sigmoid `captum-lig-causal` and perturbation XAI, conservative `max()` Vision+OCR multimodal fusion, a versioned MongoDB Policy Engine, human-in-the-loop governance, and Generative AI respectful rewriting, the platform overcomes the opacity, rigidity, and unimodal constraints of conventional moderation pipelines. Verified by 8/8 passing `pytest` tests, a 2,253-module production frontend build, and measured sub-90 ms CPU classification latency, SafeText AI provides a practical, auditable foundation for modern trust-and-safety systems.
