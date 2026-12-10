from contextlib import asynccontextmanager
import logging
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pymongo.errors import PyMongoError

from app.ai.toxicity import toxicity_engine
from app.config import get_settings
from app.database import db_manager
from app.routes import admin, auth, moderation, policies, reviews
from app.services.seeder import seed_initial_data

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("safetext")


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    await db_manager.connect(settings.MONGODB_URI, settings.MONGODB_DB)
    if db_manager.connected and db_manager.db is not None and settings.SEED_DEMO_DATA:
        await seed_initial_data(db_manager.db)

    if settings.PRELOAD_AI_MODELS:
        toxicity_engine.load_models()

    yield

    await db_manager.disconnect()


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="SafeText AI – Intelligent Explainable Content Moderation API",
        description=(
            "Production-grade multi-label toxicity detection (Detoxify + ELECTRA), "
            "Captum/SHAP Explainable AI, centralized configurable Policy Engine, "
            "Generative AI respectful rewriting, and human-in-the-loop moderation workflows."
        ),
        version="1.0.0",
        lifespan=lifespan,
        docs_url="/docs",
        redoc_url="/redoc",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.exception_handler(PyMongoError)
    async def pymongo_exception_handler(request: Request, exc: PyMongoError):
        logger.warning("Transient MongoDB error on %s: %s", request.url.path, exc)
        return JSONResponse(
            status_code=503,
            content={"detail": "Database connection temporarily interrupted. Please try again."},
        )

    prefix = settings.API_PREFIX
    app.include_router(auth.router, prefix=prefix)
    app.include_router(moderation.router, prefix=prefix)
    app.include_router(reviews.router, prefix=prefix)
    app.include_router(policies.router, prefix=prefix)
    app.include_router(admin.router, prefix=prefix)

    @app.get("/health", tags=["System"])
    async def health_check():
        current_settings = get_settings()
        llm_configured = (
            (current_settings.LLM_PROVIDER == "gemini" and bool((current_settings.GEMINI_API_KEY or "").strip()))
            or (current_settings.LLM_PROVIDER == "openai" and bool((current_settings.OPENAI_API_KEY or "").strip()))
        )
        return {
            "status": "ok" if db_manager.connected else "degraded",
            "database": {
                "connected": db_manager.connected,
                "error": db_manager.last_error,
            },
            "ai": {
                "detoxify_loaded": toxicity_engine.loaded,
                "detoxify_model": toxicity_engine.model_type,
                "detoxify_error": toxicity_engine.load_error,
                "electra_loaded": toxicity_engine.electra_model is not None,
                "electra_model": toxicity_engine.electra_name,
                "llm_provider": current_settings.LLM_PROVIDER,
                "llm_configured": llm_configured,
                "vision_configured": llm_configured,
                "explainability_enabled": current_settings.ENABLE_EXPLAINABILITY,
            },
        }

    return app


app = create_app()
