import os
import sys
from pathlib import Path

# Ensure backend/ is importable and prevent heavy eager loading during isolated unit tests
BACKEND_PATH = Path(__file__).resolve().parent.parent / "backend"
if str(BACKEND_PATH) not in sys.path:
    sys.path.insert(0, str(BACKEND_PATH))

os.environ.setdefault("PRELOAD_AI_MODELS", "false")
os.environ.setdefault("SEED_DEMO_DATA", "false")

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from mongomock_motor import AsyncMongoMockClient

from app.database import db_manager
from app.main import create_app
from app.services.seeder import seed_initial_data


@pytest_asyncio.fixture
async def test_db():
    client = AsyncMongoMockClient()
    db = client["safetext_test"]
    db_manager.set_database(db)
    await seed_initial_data(db)
    yield db
    await db_manager.disconnect()


@pytest_asyncio.fixture
async def api_client(test_db):
    app = create_app()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as client:
        yield client
