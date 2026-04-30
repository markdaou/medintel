import os
import sys
from pathlib import Path

import pytest

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))


def _get_test_db_url() -> str | None:
    return os.getenv("TEST_DATABASE_URL") or os.getenv("DATABASE_URL")


@pytest.fixture(scope="session")
def test_db_url() -> str:
    url = _get_test_db_url()
    if not url:
        pytest.skip("Set TEST_DATABASE_URL (postgresql+asyncpg://...) to run backend integration tests.")
    return url


@pytest.fixture(scope="session")
async def engine(test_db_url: str):
    from sqlalchemy import text
    from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine

    eng = create_async_engine(test_db_url, echo=False, pool_pre_ping=True)
    try:
        async with eng.begin() as conn:
            await conn.execute(text("SELECT 1"))
    except Exception as e:
        await eng.dispose()
        pytest.skip(f"Cannot connect to TEST_DATABASE_URL: {e}")

    return eng


@pytest.fixture(scope="session")
def sessionmaker(engine):
    from sqlalchemy.ext.asyncio import async_sessionmaker

    return async_sessionmaker(bind=engine, expire_on_commit=False)


@pytest.fixture
def _force_lightweight_ai():
    from app.services.ai_pipeline import EmbeddingService

    EmbeddingService._model = False
    yield


@pytest.fixture
async def _truncate_tables(sessionmaker):
    from sqlalchemy import text

    async with sessionmaker() as db:
        await db.execute(
            text(
                "TRUNCATE TABLE audit_logs, appointments, doctor_notes, prescriptions, cases, doctors, patients, users "
                "RESTART IDENTITY CASCADE"
            )
        )
        await db.commit()
    yield


@pytest.fixture
async def client(sessionmaker):
    from httpx import ASGITransport, AsyncClient

    from app.db.session import get_db
    from app.main import app

    async def override_get_db():
        async with sessionmaker() as db:
            yield db

    app.dependency_overrides[get_db] = override_get_db
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
    app.dependency_overrides.clear()
