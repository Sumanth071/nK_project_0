# SafeText AI: A Multimodal Explainable Artificial Intelligence Framework for Context-Aware Content Moderation and Dynamic Policy Governance

*Research Paper | IEEE-style manuscript*

---

## Abstract

The proliferation of user-generated content across digital platforms has increased the demand for reliable, context-aware, and transparent content moderation. Conventional toxicity detection approaches frequently rely on opaque classifiers, fixed decision thresholds, and unimodal analysis, limiting their ability to explain decisions, adapt to evolving platform policies, and identify harmful content embedded in images. This paper presents **SafeText AI**, a multimodal, explainable artificial intelligence framework that integrates six-category toxicity classification using Detoxify, auxiliary contextual representation through ELECTRA, and token-level attribution using Captum Layer Integrated Gradients, with SHAP and perturbation-based explanation support. Multimodal moderation combines vision-language model analysis with optical character recognition (OCR), enabling assessment of visual content and embedded text. A centralized, versioned policy engine applies category-specific thresholds to produce approved, flagged, or blocked decisions. Human-in-the-loop review, audit records, and generative AI-based respectful rewriting provide mechanisms for accountability and constructive communication. The system is implemented using React, FastAPI, Python-based machine learning components, and MongoDB, with reusable Python and JavaScript SDKs for external integration. This paper describes the architecture and methodology and defines an empirical evaluation plan. Quantitative performance is intentionally left for measurement rather than inferred or fabricated.

**Index Terms**—Content moderation, explainable artificial intelligence, multimodal learning, toxicity detection, human-in-the-loop learning, natural language processing, policy governance.

---

## I. INTRODUCTION

The expansion of social networking platforms, online communities, digital marketplaces, and user-generated content applications has created an increasingly complex content moderation environment. Users publish messages, comments, photographs, screenshots, and memes. Although these platforms facilitate communication and information exchange, they also enable cyberbullying, harassment, hate speech, threats, obscene language, and other forms of harmful communication.

Automated content moderation is now an important component of digital platforms. Machine learning and natural language processing techniques can identify potentially harmful content and reduce the operational burden of manual review. However, conventional moderation systems present several limitations. First, many classifiers behave as black boxes: they return a probability or binary label without identifying the words, phrases, or visual regions that influenced the prediction. Second, static thresholds are often embedded in application logic, making policy adaptation difficult. Third, text-only systems cannot assess harmful information embedded in images, screenshots, or memes. Fourth, rejection-only workflows provide little guidance for improving a user's communication. Finally, models may produce false positives or false negatives when processing sarcasm, contextual expressions, multilingual communication, and code-mixed language.

SafeText AI addresses these challenges through an integrated moderation governance platform. It separates probability estimation from policy enforcement, preserves traceable moderation decisions, and provides interfaces for users, moderators, and administrators.

### A. Research Motivation

An effective moderation platform should answer more than whether a message is harmful. It should identify the categories that contributed to a decision, indicate influential words or image regions, disclose the policy rule that was triggered, support authorized human overrides, and offer a constructive alternative when appropriate. Administrators should also be able to modify enforcement thresholds without redeploying the underlying machine learning models.

### B. Research Contributions

- Multi-label toxicity detection across six categories rather than a single harmful/non-harmful label.
- Token-level and sentence-level explanations using Captum Layer Integrated Gradients, with SHAP and perturbation occlusion support.
- Multimodal moderation combining vision-language analysis and OCR extraction for images, screenshots, and memes.
- A centralized, version-controlled policy engine that separates model probabilities from administrative enforcement thresholds.
- Human-in-the-loop review, moderator overrides, audit trails, and AI-versus-human feedback tracking.
- Generative AI-based respectful rewriting and communication coaching.
- Reusable Python and JavaScript SDKs for pre-publication moderation integration.

---

## II. RELATED WORK

### A. Automated Toxicity Detection

Perspective API is a widely known automated service for identifying potentially harmful online comments. Classification scores can support moderation workflows, but a score alone does not constitute a complete explanation or provide a configurable policy governance mechanism. Transformer-based toxicity classifiers have improved contextual language processing, although their effectiveness depends on training data, linguistic coverage, and context. Detoxify provides pretrained models that estimate toxicity, severe toxicity, obscenity, threat, insult, and identity hate. SafeText AI uses these six dimensions as its primary text-classification outputs and retains them separately from the final moderation decision.

### B. Explainable Artificial Intelligence

Sundararajan et al. introduced Integrated Gradients, an attribution technique grounded in sensitivity and implementation invariance [1]. Lundberg and Lee proposed SHAP, a unified framework for interpreting model predictions through additive feature attribution [2]. Captum provides a PyTorch interpretability library with methods including Layer Integrated Gradients. SafeText AI uses Layer Integrated Gradients on transformer embeddings and supports SHAP and perturbation occlusion as complementary methods. Feature attribution describes model behavior; it does not independently establish the objective harmfulness of a word or statement.

### C. Multimodal Content Moderation

Text and visual information can jointly determine the meaning of online content. The Hateful Memes Challenge introduced a multimodal dataset for investigating hate speech in memes and highlighted limitations of treating image and text independently [3]. This motivates SafeText AI's integration of vision-language analysis with OCR-based text extraction. The system evaluates visual safety dimensions and submits extracted text to the textual toxicity pipeline.

### D. Contextual Language Representation

Clark et al. introduced ELECTRA, a transformer pretraining approach based on replaced-token detection [4]. SafeText AI incorporates `google/electra-small-discriminator` as an auxiliary contextual representation component. ELECTRA is not treated as an independently validated toxicity classifier in this design; it complements contextual analysis rather than replacing Detoxify.

### E. Constructive Text Detoxification

Conventional moderation often rejects harmful content without offering a practical alternative. Research into controllable text detoxification investigates less toxic alternatives while attempting to preserve semantic intent. Hallinan et al. presented MaRCo, a controllable revision approach using language-model experts and anti-experts [5]. SafeText AI applies the constructive moderation concept through generative AI-based respectful rewriting and structured communication coaching.

### F. Research Gap

Prior work establishes important foundations in toxicity detection, attribution, multimodal classification, and text detoxification. These capabilities are often studied separately. SafeText AI integrates them with database-driven policies, moderator overrides, audit trails, and reusable SDKs. Its contribution is primarily architectural and operational integration; it does not claim a novel underlying transformer or attribution algorithm.

### G. References

[1] M. Sundararajan, A. Taly, and Q. Yan, "Axiomatic Attribution for Deep Networks," in *Proc. 34th International Conference on Machine Learning (ICML)*, 2017, pp. 3319–3328.

[2] S. M. Lundberg and S.-I. Lee, "A Unified Approach to Interpreting Model Predictions," in *Advances in Neural Information Processing Systems (NeurIPS)*, vol. 30, 2017.

[3] D. Kiela et al., "The Hateful Memes Challenge: Detecting Hate Speech in Multimodal Memes," in *Advances in Neural Information Processing Systems (NeurIPS)*, vol. 33, 2020.

[4] K. Clark, M.-T. Luong, Q. V. Le, and C. D. Manning, "ELECTRA: Pre-training Text Encoders as Discriminators Rather Than Generators," in *Proc. International Conference on Learning Representations (ICLR)*, 2020.

[5] S. Hallinan, A. Liu, Y. Choi, and M. Sap, "Detoxifying Text with MaRCo: Controllable Revision with Experts and Anti-Experts," in *Proc. 61st Annual Meeting of the Association for Computational Linguistics (ACL), Short Papers*, 2023.

[6] A. Vaswani et al., "Attention Is All You Need," in *Advances in Neural Information Processing Systems (NeurIPS)*, vol. 30, 2017.

[7] T. Wolf et al., "Transformers: State-of-the-Art Natural Language Processing," in *Proc. 2020 Conference on Empirical Methods in Natural Language Processing: System Demonstrations*, 2020, pp. 38–45.

[8] J. Devlin, M.-W. Chang, K. Lee, and K. Toutanova, "BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding," in *Proc. NAACL-HLT*, 2019, pp. 4171–4186.

> *Bibliographic note:* Verify complete author lists, page ranges, proceedings metadata, and the exact Detoxify, Captum, SHAP, OCR, and Perspective API references against publisher or official documentation before submission. The citations above are foundational references, not evidence that every cited technology is implemented.

---

## III. SYSTEM ARCHITECTURE

### A. Architectural Overview

SafeText AI follows a decoupled four-tier architecture that separates presentation, application orchestration, intelligent analysis, and persistent storage. This separation supports independent evolution of the user interface, moderation services, AI models, and administrative policies.

### B. Presentation and Integration Layer

The presentation layer uses React 18 and Vite. Tailwind CSS provides styling; Recharts supports analytical visualization; Lucide Icons provide interface icons; Axios handles API communication; and React Router v6 manages navigation. Fifteen role-based views cover user dashboards, text and image analysis, explainability results, moderation history, a client integration simulator, moderator workbench and review override, administrative analytics, user/RBAC management, and policy configuration. Reusable Python and JavaScript `SafeTextClient` SDKs allow external applications to submit content before publication.

### C. Backend API and Orchestration Layer

The backend uses Python 3.11, FastAPI, Pydantic v2, Uvicorn, and Motor for asynchronous MongoDB communication. It coordinates authentication, authorization, content submission, AI execution, explanation generation, policy evaluation, moderator review, rewriting, audit logging, and SDK integration. JWT authentication uses `python-jose`; `bcrypt` is used for password hashing. The roles are `user`, `moderator`, and `admin`. Users submit content and view their history; moderators review flagged content; administrators manage accounts, roles, policies, and analytics.

### D. Hybrid AI and Explainability Layer

The intelligence layer includes Detoxify for six-category text scoring; ELECTRA for auxiliary contextual representation; language and script detection for English, Hindi (Devanagari), Telugu, and Romanized Hinglish/Tenglish; Captum Layer Integrated Gradients with SHAP and perturbation occlusion support; Google Gemini or OpenAI Vision for image analysis; OCR for embedded text extraction; and generative AI for respectful rewriting and communication coaching.

### E. Persistent Data and Governance Layer

MongoDB stores seven logical collections: `users` (accounts, bcrypt hashes, roles, status, language preference); `moderation_records` (submitted content metadata, decisions, rules, versions, and review status); `toxicity_scores` (category scores and XAI payloads); `policy_settings` (versioned thresholds and active policy); `moderator_reviews` (human decisions, overrides, comments, and timestamps); `audit_logs` (security and moderation events); and `model_feedback` (AI predictions and human decisions).

### F. Architecture Figure

**Fig. 1.** Logical four-tier architecture of SafeText AI.

```text
PRESENTATION / INTEGRATION
React 18 + Vite + Tailwind | Role-based views
Python SDK                 JavaScript SDK
                    |
                    v
BACKEND API / ORCHESTRATION
FastAPI | Pydantic | JWT | RBAC | Audit | Review
                    |
                    v
HYBRID AI / EXPLAINABILITY
Text: Detoxify + ELECTRA + language detection
XAI: Captum LIG + SHAP + occlusion
Image: Vision LLM + Pillow + OCR + risk regions
Generative AI: respectful rewrite + communication coach
                    |
                    v
PERSISTENCE / POLICY GOVERNANCE
MongoDB: users | moderation_records | toxicity_scores
policy_settings | moderator_reviews | audit_logs
model_feedback
                    |
                    v
        APPROVED | FLAGGED | BLOCKED
```

---

## IV. PROPOSED METHODOLOGY

### A. Multi-Label Toxicity Classification

For an input text sequence $X$, Detoxify produces a probability vector $P(X) = [p_1, p_2, p_3, p_4, p_5, p_6]$, where the components represent toxicity, severe toxicity, obscenity, threat, insult, and identity hate. Each probability satisfies $0 \le p_i \le 1$. The maximum score is $P_{\max}(X) = \max_i p_i$, and the dominant category is $C_{\text{top}} = \arg\max_i p_i$. A message may exhibit multiple toxicity characteristics. Model outputs are stored independently of the final moderation decision.

### B. Language and Script Detection

The language component maps an input to English, Hindi, Telugu, Romanized code-mixed, or other/uncertain. It recognizes Devanagari and Telugu script patterns and supports detection of Romanized Hinglish and Tenglish expressions. Language identification does not imply equal toxicity-model accuracy across languages. The system therefore reports coverage limitations and should route uncertain or unsupported inputs for additional review where appropriate.

### C. Layer Integrated Gradients

For target category $c$, let $F_c(X)$ be the model output and $E(X)$ the embedding representation. Given a baseline $E_0$, Integrated Gradients for embedding feature $j$ is:

$$IG_j(X) = (E_j - E_{0j}) \times \int_0^1 \frac{\partial F_c(E_0 + \alpha(E - E_0))}{\partial E_j}\,d\alpha$$

The integral is approximated with $m$ interpolation steps. Embedding-level attribution is aggregated across dimensions to estimate token importance. Captum Layer Integrated Gradients is applied to the transformer embedding layer.

### D. Token Reconstruction and Risk Tiers

Subword tokens are reconstructed into readable words before display. Let $a(w)$ denote aggregated attribution for word $w$. A configured function-word dampening step is $a'(w) = \lambda a(w)$ when $w$ belongs to a neutral function-word set $S$, and $a'(w) = a(w)$ otherwise, where $0 \le \lambda < 1$. This affects displayed attribution, not the classifier probability. The UI maps contributions to `safe`, `concerning`, and `harmful` tiers using visualization cutoffs $\tau_1$ and $\tau_2$. Sentence-level attribution is calculated by aggregating token contributions within sentence boundaries. The natural-language `human_explanation` is derived from available attribution information.

**Explainability integrity constraint:** If attribution cannot be computed, the service returns `available=false` and an explicit reason. It does not invent token highlights. Attribution describes model behavior and should not be interpreted as proof of intent or causality.

### E. Multimodal Image Moderation

Uploaded images are validated using Pillow. A vision-language model evaluates six dimensions: `nsfw_adult`, `graphic_violence`, `hate_symbols`, `harassment_memes`, `weapons_threat`, and `safe_content`. OCR extracts text embedded in screenshots and memes. Extracted text is processed by the text toxicity and explainability pipeline. Thus, image moderation combines visual safety assessment with textual analysis of embedded content.

### F. Vision and OCR Fusion

Let $V_T = f_T(\text{OCR}(I))$ denote toxicity scores for OCR text and $V_V = f_V(I)$ denote visual scores. A modality-aware fusion operator $\Phi$ combines the two evidence streams: $P_{\text{fusion}} = \Phi(V_T, V_V)$. A weighted expression such as $P_{\text{fusion}} = \alpha V_T + (1 - \alpha) V_V$ is a possible general formulation, but it must only be described as the deployed fusion equation if the actual implementation uses that operation. Visual and textual category outputs should remain separately identifiable. Risk regions are represented as `[ymin, xmin, ymax, xmax]`, with each coordinate normalized to `[0, 1000]`, for frontend overlays.

### G. Centralized Dynamic Policy Engine

For category $i$, the active policy defines flag threshold $F_i$ and block threshold $B_i$, with $0 \le F_i < B_i \le 1$. The decision is `APPROVED` when $p_i < F_i$; `FLAGGED` when $F_i \le p_i < B_i$; and `BLOCKED` when $p_i \ge B_i$. The overall decision is the highest applicable severity across evaluated categories, ordered `APPROVED < FLAGGED < BLOCKED`. Active versioned thresholds are retrieved from MongoDB `policy_settings`. Each moderation record stores the policy version and exact `triggered_rules`. Visual categories can use independently configured thresholds where their score semantics are defined.

### H. Human-in-the-Loop Moderation

Flagged content is routed to `PENDING_REVIEW`. Moderators inspect the original content, category scores, explanations, visual risk regions, triggered rules, and relevant history. They may approve or reject content and add a comment. The automated decision $D_{\text{AI}}$ and human decision $D_H$ are stored in `model_feedback`. For $N$ reviewed samples, decision agreement is:

$$\text{Agreement} = \frac{1}{N} \sum_{j=1}^N \mathbb{I}(D_{\text{AI},j} = D_{H,j}) \times 100\%$$

Agreement measures consistency with human decisions; it is not equivalent to classifier accuracy unless the human labels are independently validated.

### I. Generative AI-Based Respectful Rewriting

The rewrite service aims to preserve the user's semantic intention while reducing hostile phrasing. If $X$ is the original message and $X'$ the rewrite, the intended objective is to maximize semantic similarity while reducing toxicity: maximize $\text{Similarity}(X, X')$, subject to $\text{Toxicity}(X') < \text{Toxicity}(X)$, while preserving essential intent. These are design objectives and require empirical evaluation; they are not guaranteed for every generation. The communication coach returns structured fields: `intent_analysis`, `tone_nuance`, `constructive_tip`, and `suggested_rewrite`. Gemini or OpenAI services are called server-side.

---

## V. IMPLEMENTATION DETAILS

### A. Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 18, Vite, Tailwind CSS, React Router v6, Recharts, Lucide Icons, Axios |
| Backend | Python 3.11, FastAPI, Pydantic v2, Uvicorn, Motor |
| Database and security | MongoDB, JWT (`python-jose`), `bcrypt` |
| Text AI | Detoxify, Hugging Face ELECTRA |
| Explainability | Captum Layer Integrated Gradients, SHAP, perturbation occlusion |
| Image and generation | Pillow, OCR component, Gemini / OpenAI Vision and generative APIs |

### B. API Architecture

The backend exposes REST-oriented services for authentication, moderation, explainability, history, rewriting, coaching, review, policy, and analytics. Representative logical routes are listed below; exact paths and methods must be reconciled with the deployed FastAPI route definitions before publication.

| Functional area | Representative route | Purpose |
|---|---|---|
| Authentication | `/api/auth/login` | Authenticate users |
| Authentication | `/api/auth/register` | Register accounts |
| User management | `/api/users` | Manage accounts |
| Text moderation | `/api/moderation/analyze` | Analyze submitted text |
| Image moderation | `/api/moderation/analyze-image` | Analyze uploaded images |
| Explainability | `/api/moderation/{id}/explanation` | Retrieve explanation data |
| History | `/api/moderation/history` | Retrieve moderation records |
| Rewrite / coach | `/api/moderation/rewrite`; `/api/coach` | Generate constructive guidance |
| Reviews | `/api/reviews` | Manage moderator reviews |
| Policy | `/api/policies`; `/api/policies/update` | Read and update policies |
| Analytics | `/api/analytics` | Retrieve moderation statistics |

### C. Authentication and Authorization

JWT-based authentication and role-based authorization protect application functions. Passwords are stored using `bcrypt` hashes rather than plaintext. Administrative policy changes and role modifications are restricted to authorized administrators; moderator review operations are restricted to moderator accounts. Audit records capture important activities, including authentication, analysis, rewriting, reviews, policy changes, and role modifications.

### D. Explainability Availability

Attribution may fail because of unsupported inputs, model errors, memory limitations, or incompatible configurations. The API explicitly identifies unavailable attribution rather than returning artificial highlights. This preserves the distinction between model-derived evidence and missing diagnostic information.

### E. Client SDK Integration

The Python and JavaScript `SafeTextClient` SDKs accept a configured API endpoint and credentials, submit content for moderation, and return a decision with associated metadata. Approved content may proceed to publication; flagged content is held for human review; blocked content is prevented from publication according to the configured policy. A rewrite can optionally be presented to the user. This supports pre-publication interception rather than relying only on post-publication reporting.

---

## VI. EXPERIMENTAL SETUP AND EVALUATION PLAN

### A. Evaluation Objectives

Evaluation should examine toxicity classification, explanation reliability, multimodal detection, policy enforcement correctness, and human moderation/system performance. No benchmark values are claimed here because verified dataset results and measured execution traces were not supplied.

### B. Software Testing Environment

The backend test plan uses `pytest` for unit, integration, and AI-engine verification. Unit tests should cover preprocessing, language detection, score normalization, policy validation, decision mapping, token reconstruction, attribution availability, OCR response validation, bounding-box normalization, and authorization. Integration tests should cover FastAPI behavior, MongoDB persistence, authentication, moderation records, policy retrieval, moderator reviews, audit events, feedback storage, and SDK request/response handling. AI verification should cover expected Detoxify outputs, ELECTRA initialization, Captum/SHAP/occlusion execution where enabled, vision response validation, OCR behavior, structured generative responses, and graceful external-service failure. Security tests should examine invalid JWTs, role escalation, password handling, upload validation, unauthorized policy changes, and sensitive data exposure.

### C. Qualitative Test Scenarios

| Test | Input category | Expected behavior |
|---|---|---|
| TC-01 | Safe text | Low toxicity scores and `APPROVED` under active policy |
| TC-02 | Mildly offensive text | Category attribution and possible `FLAGGED` outcome |
| TC-03 | Threatening text | Threat score and policy-based `BLOCKED` outcome |
| TC-04 | Hindi text | Script identification and coverage-aware analysis |
| TC-05 | Telugu text | Telugu script identification and applicable analysis |
| TC-06 | Romanized Hinglish/Tenglish | Code-mixed detection and transparent coverage reporting |
| TC-07 | Harmful meme | Combined visual and OCR analysis |
| TC-08 | Harmless image | Safe visual classification |
| TC-09 | Image with embedded offensive text | OCR extraction and text toxicity analysis |
| TC-10 | Attribution failure | Explicit `available=false` response |
| TC-11 | Moderator override | Human decision and audit information recorded |
| TC-12 | Policy modification | Validated new policy version activated |
| TC-13 | Respectful rewrite | Structured rewritten content returned |
| TC-14 | Unauthorized admin operation | Access denied |

### D. Quantitative Evaluation Metrics

For binary category labels, $\text{precision} = \text{TP}/(\text{TP}+\text{FP})$, $\text{recall} = \text{TP}/(\text{TP}+\text{FN})$, and $F_1 = 2(\text{precision} \times \text{recall})/(\text{precision} + \text{recall})$. Because the classifier is multi-label, these metrics should be reported per category and summarized using macro averages. ROC-AUC should likewise be reported per category and as a macro average. Decision agreement is the fraction of reviewed samples for which automated and human decisions match. Cohen's kappa may supplement agreement to account for chance agreement. Explanation availability is the number of successful eligible explanation requests divided by all eligible requests. End-to-end latency should be reported separately for text and image paths, preferably as median and 95th percentile, with external service latency reported separately.

### E. Results and Metrics Template

| Metric | Text analysis | Image analysis |
|---|---|---|
| Mean latency (ms) | `[INSERT MEASURED VALUE]` | `[INSERT MEASURED VALUE]` |
| Median latency (ms) | `[INSERT MEASURED VALUE]` | `[INSERT MEASURED VALUE]` |
| P95 latency (ms) | `[INSERT MEASURED VALUE]` | `[INSERT MEASURED VALUE]` |
| Precision (%) | `[INSERT MEASURED VALUE]` | `[INSERT MEASURED VALUE]` |
| Recall (%) | `[INSERT MEASURED VALUE]` | `[INSERT MEASURED VALUE]` |
| Macro F1-score | `[INSERT MEASURED VALUE]` | `[INSERT MEASURED VALUE]` |
| Macro ROC-AUC | `[INSERT MEASURED VALUE]` | `[INSERT MEASURED VALUE]` |
| Explanation availability (%) | `[INSERT MEASURED VALUE]` | `[INSERT MEASURED VALUE]` |
| AI-human agreement (%) | `[INSERT MEASURED VALUE]` | `[INSERT MEASURED VALUE]` |

| Operational parameter | Measured value |
|---|---|
| Total test samples | `[INSERT MEASURED VALUE]` |
| Safe / flagged / blocked samples | `[INSERT MEASURED VALUE]` |
| Image samples | `[INSERT MEASURED VALUE]` |
| Code-mixed samples | `[INSERT MEASURED VALUE]` |
| Completed moderator reviews | `[INSERT MEASURED VALUE]` |
| Policy enforcement test pass rate | `[INSERT MEASURED VALUE]` |
| SDK integration test pass rate | `[INSERT MEASURED VALUE]` |

### F. Recommended Datasets

Potential evaluation datasets include Jigsaw Toxic Comment Classification for multi-label toxicity, Civil Comments for toxicity and identity-related bias, and the Hateful Memes Dataset for multimodal hate-speech detection. Hindi, Telugu, Hinglish, and Tenglish evaluation requires an appropriately annotated Indic/code-mixed dataset. Multiple annotators should label custom data, and data splitting should be performed at source or conversation level where appropriate to reduce leakage. Benign identity-related discussion and contextual examples should be included to assess false positives.

### G. Ablation Study

| Configuration | Components | Objective |
|---|---|---|
| A | Detoxify only | Text classification baseline |
| B | Detoxify + XAI | Explanation availability and usefulness |
| C | Detoxify + auxiliary ELECTRA | Contextual component contribution |
| D | Vision only | Visual moderation baseline |
| E | Vision + OCR + Detoxify | Multimodal analysis contribution |
| F | Full system | Integrated framework evaluation |

Ablation comparisons must use equivalent data, thresholds, and test conditions. Enabling an additional model does not itself establish a performance improvement; the evaluation task and metric must be explicitly defined.

---

## VII. ETHICAL CONSIDERATIONS, LIMITATIONS, AND FUTURE WORK

### A. Linguistic and Cultural Bias

Toxicity detection is sensitive to context, culture, sarcasm, and reclaimed language. Hinglish and Tenglish combine English vocabulary with Hindi or Telugu grammar and may be transliterated into Latin script. Models trained primarily on English can misclassify neutral expressions or miss harmful meanings. Script detection does not establish equivalent model coverage. Larger annotated datasets representing regional linguistic variation are required.

### B. False Positives and False Negatives

False positives may suppress legitimate expression, while false negatives may allow abusive content to remain accessible. Human review can reduce dependence on automated decisions for ambiguous cases, but moderator decisions also require consistency, documentation, and periodic quality assessment.

### C. External Generative AI Dependencies

Vision and rewriting components depend on external services such as Gemini or OpenAI. This introduces network availability, latency, cost, rate-limit, model-version, and data-processing considerations. Production deployments should implement timeouts, bounded retries, structured errors, and fallback behavior. Sensitive content should be transmitted only under appropriate privacy, contractual, and governance controls.

### D. Explainability Limitations

Attribution methods estimate feature contributions to model predictions but do not prove causality or reveal human intent. Gradient attribution may depend on baseline selection, model architecture, and tokenization. Future evaluation should measure explanation faithfulness, stability, and human interpretability.

### E. Human Oversight and Accountability

Moderator overrides should not automatically be treated as unquestionable ground truth. Training, disagreement resolution, and review guidelines are necessary. Audit records should preserve the original prediction, policy version, moderator decision, and timestamps.

### F. Data Privacy and Security

Moderation records may contain sensitive user information. Access should be restricted by role. Production improvements should include encryption at rest and in transit, secure credential management, retention policies, audit-log integrity protection, data minimization, and privacy-aware external AI integration. Logical immutability of audit records must be enforced through database permissions and tamper-resistant storage rather than assumed from collection design.

### G. Future Work

Future directions include active learning from `model_feedback` to identify recurring disagreements and prioritize samples for expert annotation; expanded multilingual and Indic-language coverage; joint vision-language representations and cross-modal attention; explanation faithfulness and stability evaluation; administrator-approved, evidence-based policy recommendations; asynchronous processing and inference optimization; privacy-preserving inference; and richer moderator analytics for disagreement and false-positive monitoring.

---

## VIII. CONCLUSION

This paper presented SafeText AI, a multimodal and explainable artificial intelligence framework for context-aware content moderation and centralized policy governance. The architecture integrates six-category Detoxify classification, auxiliary ELECTRA contextual representation, token-level explainability through Captum Layer Integrated Gradients, and complementary SHAP and perturbation-based attribution. Vision-language analysis and OCR extend moderation to harmful content embedded in images, screenshots, and memes. A centralized, version-controlled policy engine separates model probabilities from enforcement decisions and supports category-specific flagging and blocking thresholds. Human review, moderator overrides, audit logging, and AI-human feedback provide a governance mechanism, while generative AI rewriting and communication coaching offer constructive intervention. The implementation combines React 18, FastAPI, Python AI components, MongoDB, and reusable Python and JavaScript SDKs. The framework addresses architectural limitations of opaque, static, and unimodal moderation, but its effectiveness must be established through reproducible benchmarks, multilingual testing, explanation evaluation, security assessment, and measured performance experiments. SafeText AI provides a foundation for moderation that is interpretable, configurable, auditable, and constructive.

> *Submission preparation:* Before IEEE submission, replace all result placeholders with measured values; verify API routes and the actual multimodal fusion implementation against source code; add exact software/model citations; insert author names and affiliations; and apply the target conference or journal's official IEEE template. This document is an IEEE-style research manuscript, not a claim of IEEE acceptance or a guarantee of strict IEEE two-column pagination.
