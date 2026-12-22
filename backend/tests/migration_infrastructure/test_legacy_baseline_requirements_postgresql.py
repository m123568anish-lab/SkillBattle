from __future__ import annotations

import os
import uuid
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from alembic.migration import MigrationContext
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.engine import make_url
from sqlalchemy.exc import ProgrammingError
from sqlalchemy.pool import NullPool

from app.core.config import settings
from app.database import database as database_module
from app.database.migration_infrastructure.migration_coordinator import (
    acquire_postgresql_migration_ownership,
)


BACKEND_ROOT = Path(__file__).resolve().parents[2]
TEST_URL = os.environ.get("QUBIRA_TEST_POSTGRESQL_URL", "")
TEST_URL_OBJ = make_url(TEST_URL) if TEST_URL else None
SAFE_TARGET = (
    TEST_URL_OBJ is not None
    and TEST_URL_OBJ.get_backend_name() == "postgresql"
    and TEST_URL_OBJ.host in {"127.0.0.1", "localhost", "::1"}
    and (TEST_URL_OBJ.database or "").startswith("qubira_test_")
)

pytestmark = pytest.mark.skipif(
    not SAFE_TARGET,
    reason="Requires a disposable loopback PostgreSQL test database.",
)


def test_legacy_root_requires_a_preexisting_schema_and_rolls_back(monkeypatch) -> None:
    assert TEST_URL_OBJ is not None
    database_name = f"qubira_test_legacy_root_{uuid.uuid4().hex}"
    admin_engine = create_engine(
        TEST_URL_OBJ.set(database="postgres"),
        poolclass=NullPool,
    )
    database_created = False
    try:
        with admin_engine.connect().execution_options(
            isolation_level="AUTOCOMMIT"
        ) as admin_connection:
            admin_connection.execute(text(f'CREATE DATABASE "{database_name}"'))
        database_created = True
        test_url = TEST_URL_OBJ.set(database=database_name)
        config = Config(str(BACKEND_ROOT / "alembic.ini"))
        config.set_main_option("sqlalchemy.url", str(test_url).replace("%", "%%"))

        with acquire_postgresql_migration_ownership(test_url) as ownership:
            connection = ownership.connection
            monkeypatch.setattr(database_module, "engine", connection.engine)
            monkeypatch.setattr(settings, "DATABASE_URL", str(test_url))
            monkeypatch.setattr(settings, "MIGRATION_DATABASE_URL", str(test_url))
            config.attributes["connection"] = connection
            config.attributes["migration_ownership"] = ownership

            assert inspect(connection).get_table_names() == []
            with pytest.raises(ProgrammingError) as error:
                command.upgrade(config, "d1f5a8e7c2b4")

            assert 'relation "users" does not exist' in str(error.value.orig).lower()
            connection.rollback()
            assert inspect(connection).get_table_names() == []
            assert MigrationContext.configure(connection).get_current_revision() is None
    finally:
        if database_created:
            with admin_engine.connect().execution_options(
                isolation_level="AUTOCOMMIT"
            ) as admin_connection:
                admin_connection.execute(
                    text(f'DROP DATABASE IF EXISTS "{database_name}"')
                )
        admin_engine.dispose()
