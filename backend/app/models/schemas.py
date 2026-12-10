from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, EmailStr, Field, model_validator

RoleType = Literal["user", "moderator", "admin"]
ContentType = Literal["text", "image"]
DecisionType = Literal["APPROVED", "FLAGGED", "BLOCKED"]
ReviewStatusType = Literal[
    "AUTO_APPROVED",
    "PENDING_REVIEW",
    "REVIEWED_APPROVED",
    "REVIEWED_REJECTED",
    "BLOCKED",
]
IndicatorType = Literal["safe", "concerning", "harmful"]

TOXICITY_CATEGORIES = (
    "toxicity",
    "severe_toxicity",
    "obscene",
    "threat",
    "insult",
    "identity_hate",
)


class UserCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    preferred_language: str = Field(default="en", max_length=20)


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1)


class UserUpdateProfile(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=100)
    preferred_language: Optional[str] = Field(default=None, max_length=20)


class UserChangePassword(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=8, max_length=128)


class UserAdminUpdate(BaseModel):
    role: Optional[RoleType] = None
    is_active: Optional[bool] = None
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=100)


class UserOut(BaseModel):
    id: str
    full_name: str
    email: EmailStr
    role: RoleType
    is_active: bool
    preferred_language: str = "en"
    created_at: datetime


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class CategoryThreshold(BaseModel):
    flag_threshold: float = Field(..., ge=0.05, le=0.95)
    block_threshold: float = Field(..., ge=0.10, le=0.99)

    @model_validator(mode="after")
    def check_ordering(self) -> "CategoryThreshold":
        if self.flag_threshold >= self.block_threshold:
            raise ValueError("flag_threshold must be strictly lower than block_threshold")
        return self


class PolicyThresholds(BaseModel):
    toxicity: CategoryThreshold
    severe_toxicity: CategoryThreshold
    obscene: CategoryThreshold
    threat: CategoryThreshold
    insult: CategoryThreshold
    identity_hate: CategoryThreshold


class PolicyCreateUpdate(BaseModel):
    name: str = Field(..., min_length=3, max_length=100)
    description: str = Field(default="", max_length=400)
    thresholds: PolicyThresholds
    auto_rewrite_suggestion: bool = True


class PolicyOut(BaseModel):
    id: str
    version: int
    name: str
    description: str
    is_active: bool
    thresholds: PolicyThresholds
    auto_rewrite_suggestion: bool
    updated_by: Optional[str] = None
    updated_at: datetime


class AnalyzeRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=5000)
    language_hint: Optional[str] = Field(default="auto", max_length=20)
    include_explanation: bool = True


class TokenAttribution(BaseModel):
    word: str
    score: float
    indicator: IndicatorType


class SentenceExplanation(BaseModel):
    index: int
    text: str
    top_category: str
    score: float
    indicator: IndicatorType
    key_words: List[str] = Field(default_factory=list)
    reason: str


class ExplanationResult(BaseModel):
    available: bool
    method: str
    reason: Optional[str] = None
    summary: Optional[str] = None
    human_explanation: Optional[str] = None
    target_category: Optional[str] = None
    tokens: List[TokenAttribution] = Field(default_factory=list)
    influential_words: List[str] = Field(default_factory=list)
    sentences: List[SentenceExplanation] = Field(default_factory=list)


class LanguageDetectionOut(BaseModel):
    detected_code: str
    detected_name: str
    is_code_mixed: bool
    model_natively_supported: bool
    notes: str


class TriggeredRule(BaseModel):
    category: str
    score: float
    threshold: float
    action: DecisionType


class ImageRiskRegion(BaseModel):
    label: str
    indicator: IndicatorType
    confidence: float = Field(..., ge=0.0, le=1.0)
    box_2d: List[int] = Field(default_factory=list)
    reason: str


class ImageVisualCue(BaseModel):
    label: str
    score: float = Field(..., ge=0.0, le=1.0)
    indicator: IndicatorType
    detail: str


class ImageModerationData(BaseModel):
    filename: str
    mime_type: str
    width: int
    height: int
    size_bytes: int
    thumbnail_base64: Optional[str] = None
    extracted_text: str = ""
    context_text: Optional[str] = None
    visual_categories: Dict[str, float] = Field(default_factory=dict)
    visual_cues: List[ImageVisualCue] = Field(default_factory=list)
    risk_regions: List[ImageRiskRegion] = Field(default_factory=list)
    visual_summary: Optional[str] = None
    vision_available: bool = True
    vision_provider: Optional[str] = None
    vision_model: Optional[str] = None
    vision_error: Optional[str] = None


class ModerationRecordOut(BaseModel):
    id: str
    user_id: str
    user_name: Optional[str] = None
    content_type: ContentType = "text"
    original_text: str
    detected_language: LanguageDetectionOut
    scores: Dict[str, float]
    max_score: float
    top_category: str
    decision: DecisionType
    status: ReviewStatusType
    triggered_rules: List[TriggeredRule] = Field(default_factory=list)
    explanation: ExplanationResult
    image_data: Optional[ImageModerationData] = None
    rewritten_text: Optional[str] = None
    rewrite_provider: Optional[str] = None
    ai_coach: Optional[Dict[str, Any]] = None
    model_version: str
    electra_signal: Optional[Dict[str, Any]] = None
    policy_version: int
    created_at: datetime
    latest_review: Optional[Dict[str, Any]] = None


class AICoachOut(BaseModel):
    available: bool
    provider: Optional[str] = None
    model: Optional[str] = None
    intent_analysis: Optional[str] = None
    tone_nuance: Optional[str] = None
    constructive_tip: Optional[str] = None
    suggested_rewrite: Optional[str] = None
    error: Optional[str] = None


class RewriteRequest(BaseModel):
    record_id: Optional[str] = None
    text: Optional[str] = Field(default=None, min_length=1, max_length=5000)


class RewriteResponse(BaseModel):
    available: bool
    provider: Optional[str] = None
    model: Optional[str] = None
    original_text: str
    rewritten_text: Optional[str] = None
    explanation: Optional[str] = None
    error: Optional[str] = None


class ModeratorReviewCreate(BaseModel):
    final_decision: DecisionType
    comment: str = Field(..., min_length=2, max_length=1000)


class ModeratorReviewOut(BaseModel):
    id: str
    record_id: str
    moderator_id: str
    moderator_name: Optional[str] = None
    previous_decision: DecisionType
    final_decision: DecisionType
    comment: str
    reviewed_at: datetime


class AISettingsUpdate(BaseModel):
    llm_provider: Optional[Literal["gemini", "openai", "none"]] = None
    gemini_api_key: Optional[str] = Field(default=None, max_length=256)
    gemini_model: Optional[str] = Field(default=None, max_length=100)
    openai_api_key: Optional[str] = Field(default=None, max_length=256)
    openai_model: Optional[str] = Field(default=None, max_length=100)
    enable_explainability: Optional[bool] = None
    explainability_method: Optional[Literal["captum", "shap"]] = None
