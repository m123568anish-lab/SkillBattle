"""
=========================================================

SkillBattle

Database Session

Production SQLAlchemy 2.x Async Session & Context Manager

=========================================================
"""

from __future__ import annotations

import logging
import os
from contextlib import asynccontextmanager
from collections.abc import AsyncGenerator, AsyncIterator

from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy import event
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import ORMExecuteState, Session as SyncSession
from sqlalchemy.pool import NullPool
from fastapi import HTTPException

from app.core.config import normalize_async_database_url, settings

logger = logging.getLogger(__name__)

_REQUEST_HAS_WRITES = "request_has_database_writes"


@event.listens_for(SyncSession, "after_flush")
def _mark_flushed_writes(session: SyncSession, _: object) -> None:
    session.info[_REQUEST_HAS_WRITES] = True


@event.listens_for(SyncSession, "do_orm_execute")
def _mark_statement_writes(state: ORMExecuteState) -> None:
    if state.is_insert or state.is_update or state.is_delete:
        state.session.info[_REQUEST_HAS_WRITES] = True


@event.listens_for(SyncSession, "after_commit")
@event.listens_for(SyncSession, "after_rollback")
def _clear_request_write_marker(session: SyncSession) -> None:
    session.info.pop(_REQUEST_HAS_WRITES, None)

# ---------------------------------------------------------
# Database URL
# ---------------------------------------------------------

_raw_url = normalize_async_database_url(str(settings.ASYNC_DATABASE_URL))

# Guarantee the asyncpg driver is specified for PostgreSQL URLs.
# Without this, SQLAlchemy defaults to psycopg2 which is not installed.
if _raw_url.startswith("postgres://"):
    DATABASE_URL = _raw_url.replace("postgres://", "postgresql+asyncpg://", 1)
elif _raw_url.startswith("postgresql://"):
    DATABASE_URL = _raw_url.replace("postgresql://", "postgresql+asyncpg://", 1)
elif _raw_url.startswith("postgresql+psycopg://"):
    DATABASE_URL = _raw_url.replace("postgresql+psycopg://", "postgresql+asyncpg://", 1)
elif _raw_url.startswith("postgresql+psycopg2://"):
    DATABASE_URL = _raw_url.replace("postgresql+psycopg2://", "postgresql+asyncpg://", 1)
else:
    DATABASE_URL = _raw_url

# ---------------------------------------------------------
# Engine Configuration
# ---------------------------------------------------------

engine_kwargs = {
    "echo": settings.DEBUG,
    "future": True,
    "pool_pre_ping": True,
}

# Optimize for PostgreSQL in production environment
if "postgresql" in DATABASE_URL:
    engine_kwargs["connect_args"] = {
        "timeout": 15,
        "command_timeout": 15,
    }
    if (
        os.environ.get("QUBIRA_TEST_MODE") == "1"
        and settings.ENVIRONMENT.strip().casefold() == "test"
    ):
        # Asyncpg connections must not be reused across pytest's per-test event loops.
        engine_kwargs["poolclass"] = NullPool
        logger.info("PostgreSQL async engine configured for isolated test mode (NullPool)")
    else:
        engine_kwargs.update({
            "pool_size": 5,
            "max_overflow": 10,
            "pool_timeout": 15,
            "pool_recycle": 300,
            "pool_pre_ping": True,
        })
        logger.info("🐘 Enterprise Async engine configured for PostgreSQL (pool_size=5, max_overflow=10)")
else:
    logger.info("📁 Async engine configured for SQLite")

from pathlib import Path

# If using a relative SQLite async URL, ensure it points to an absolute path
if DATABASE_URL.startswith("sqlite"):
    try:
        url_path = DATABASE_URL.split("sqlite+aiosqlite:///", 1)[1]
    except Exception:
        url_path = None

    if url_path and (url_path.startswith("./") or not Path(url_path).is_absolute()):
        backend_dir = Path(__file__).resolve().parents[3]
        db_path = (backend_dir / url_path.lstrip("./"))
        db_path.parent.mkdir(parents=True, exist_ok=True)
        DATABASE_URL = f"sqlite+aiosqlite:///{db_path.as_posix()}"

engine = create_async_engine(DATABASE_URL, **engine_kwargs)

# ---------------------------------------------------------
# Session Factory
# ---------------------------------------------------------

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False,
    autocommit=False,
)

# ---------------------------------------------------------
# Async Context Manager for Service & Repository Layers
# ---------------------------------------------------------

@asynccontextmanager
async def async_session_ctx() -> AsyncIterator[AsyncSession]:
    """
    Transactional Async Session Context Manager.
    Guarantees clean release and commit/rollback handling for all DB operations.
    Usage:
        async with async_session_ctx() as session:
            ...
    """
    async with AsyncSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()

# ---------------------------------------------------------
# FastAPI Dependency
# ---------------------------------------------------------

async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with AsyncSessionLocal() as session:
        try:
            yield session
            if (
                session.is_active
                and session.in_transaction()
                and session.sync_session.info.get(_REQUEST_HAS_WRITES)
            ):
                await session.commit()
        except HTTPException:
            try:
                if not session.is_active or session.in_transaction():
                    await session.rollback()
            except Exception as rollback_error:
                logger.error(
                    "Database rollback failed (%s)",
                    type(rollback_error).__name__,
                )
            raise
        except SQLAlchemyError as exc:
            try:
                await session.rollback()
            except Exception as rollback_error:
                logger.error(
                    "Database rollback failed (%s)",
                    type(rollback_error).__name__,
                )
            logger.exception(
                "Database transaction failed; rollback attempted (error_type=%s).",
                type(exc).__name__,
            )
            raise
        except Exception as exc:
            try:
                await session.rollback()
            except Exception as rollback_error:
                logger.error(
                    "Database rollback failed (%s)",
                    type(rollback_error).__name__,
                )
            logger.exception(
                "Request handling failed; database rollback attempted (error_type=%s).",
                type(exc).__name__,
            )
            raise
        finally:
            await session.close()