from __future__ import annotations

import importlib.util
import json
import os
import uuid
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from alembic.migration import MigrationContext
from alembic.operations import Operations
from sqlalchemy import inspect, text
from sqlalchemy.engine import make_url
from sqlalchemy.pool import NullPool
from sqlalchemy import create_engine

from app.core.config import settings
from app.database import database as database_module
from app.database.migration_infrastructure.migration_coordinator import (
    acquire_postgresql_migration_ownership,
)
from app.database.migration_preflight import compare_model_schema
from app.database.staging_migration import validate_staging_schema_delta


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
    reason="Requires a fresh uniquely named loopback PostgreSQL test database.",
)


def _load_revision(filename: str, module_name: str, *, epoch: bool = False):
    directory = "alembic_epoch/versions" if epoch else "alembic/versions"
    path = BACKEND_ROOT / directory / filename
    spec = importlib.util.spec_from_file_location(module_name, path)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _run_migration(connection, migration) -> None:
    with Operations.context(MigrationContext.configure(connection)):
        migration.upgrade()


def test_d1f5_to_f9_migration_reconciles_models_and_preserves_legacy_rows(
    monkeypatch,
) -> None:
    assert TEST_URL_OBJ is not None
    test_database_name = f"qubira_test_phase32n_{uuid.uuid4().hex}"
    admin_engine = create_engine(
        TEST_URL_OBJ.set(database="postgres"),
        poolclass=NullPool,
    )
    with admin_engine.connect().execution_options(
        isolation_level="AUTOCOMMIT"
    ) as connection:
        connection.execute(text(f'CREATE DATABASE "{test_database_name}"'))
    test_url = TEST_URL_OBJ.set(database=test_database_name)
    engine = create_engine(test_url, poolclass=NullPool)
    baseline = _load_revision(
        "094cdd2eab54_create_postgresql_epoch_baseline.py",
        "phase32n_epoch_baseline",
        epoch=True,
    )
    placement = _load_revision(
        "f9a1b2c3d4e5_add_placement_jobs_and_question_provenance.py",
        "phase32n_placement_revision",
    )
    try:
        with engine.begin() as connection:
            _run_migration(connection, baseline)
            connection.execute(
                text(
                    "INSERT INTO questions ("
                    "id, title, slug, description, difficulty, question_type, "
                    "options, correct_option, buggy_code, fixed_code_reference, "
                    "rubric, explanation, constraints, examples, hidden_test_cases, "
                    "company_tags, topic_tags, skill_category, estimated_time_minutes, "
                    "is_ai_generated, is_validated, is_active, created_at"
                    ") VALUES (1, 'Synthetic question', 'synthetic-question', "
                    "'Synthetic description', 'easy', 'coding', '[]', '', '', '', "
                    "'{}', '', '', '[]', '[]', '[]', '[]', 'algorithms', 10, "
                    "false, true, true, CURRENT_TIMESTAMP)"
                )
            )
            connection.execute(
                text(
                    "CREATE TABLE alembic_version "
                    "(version_num VARCHAR(32) NOT NULL)"
                )
            )
            connection.execute(
                text(
                    "INSERT INTO alembic_version (version_num) "
                    "VALUES ('d1f5a8e7c2b4')"
                )
            )

        with engine.connect() as connection:
            before = compare_model_schema(connection)
            connection.rollback()
        print(
            "Schema differences before f9:\n"
            + json.dumps(before, indent=2, default=str)
        )
        assert len(before) == 44, json.dumps(before, indent=2, default=str)
        assert validate_staging_schema_delta(before) == {
            "difference_count": 44,
            "operations": {
                "add_column": 17,
                "add_fk": 1,
                "add_index": 23,
                "add_table": 3,
            },
            "matches_reviewed_target": True,
        }
        assert {
            item["operation"] for item in before
        } == {"add_table", "add_column", "add_index", "add_fk"}

        config = Config(str(BACKEND_ROOT / "alembic.ini"))
        config.set_main_option(
            "sqlalchemy.url",
            str(test_url).replace("%", "%%"),
        )
        with acquire_postgresql_migration_ownership(test_url) as ownership:
            monkeypatch.setattr(database_module, "engine", ownership.connection.engine)
            monkeypatch.setattr(settings, "DATABASE_URL", str(test_url))
            monkeypatch.setattr(settings, "MIGRATION_DATABASE_URL", str(test_url))
            config.attributes["connection"] = ownership.connection
            config.attributes["migration_ownership"] = ownership
            command.upgrade(config, "head")
            current_revision = MigrationContext.configure(
                ownership.connection
            ).get_current_revision()
            assert current_revision == placement.revision

            command.upgrade(config, "head")
            assert MigrationContext.configure(
                ownership.connection
            ).get_current_revision() == placement.revision

            after_f9 = compare_model_schema(ownership.connection)
            print(
                "Schema differences after f9:\n"
                + json.dumps(after_f9, indent=2, default=str)
            )
            if after_f9:
                raise AssertionError(json.dumps(after_f9, indent=2, default=str))
            row = ownership.connection.execute(
                text(
                    "SELECT id, question_type, question_kind, verification_status, "
                    "approval_status, lifecycle_state, failure_reasons "
                    "FROM questions WHERE id = 1"
                )
            ).one()
            assert row == (
                1,
                "coding",
                "coding",
                "approved",
                "approved",
                "PUBLISHED",
                [],
            )
            assert set(inspect(ownership.connection).get_table_names()) >= {
                "placement_jobs",
                "placement_source_records",
                "placement_inventory_targets",
            }
            assert {
                index["name"]
                for index in inspect(ownership.connection).get_indexes(
                    "placement_inventory_targets"
                )
            } >= {
                "ix_placement_inventory_targets_company",
                "ix_placement_inventory_targets_difficulty",
                "ix_placement_inventory_targets_question_type",
                "ix_placement_inventory_targets_role",
                "ix_placement_inventory_targets_topic",
            }
            assert {
                foreign_key["name"]
                for foreign_key in inspect(ownership.connection).get_foreign_keys(
                    "questions"
                )
            } >= {"fk_questions_duplicate_of_id_questions"}
    finally:
        engine.dispose()
        with admin_engine.connect().execution_options(
            isolation_level="AUTOCOMMIT"
        ) as connection:
            connection.execute(
                text(f'DROP DATABASE IF EXISTS "{test_database_name}"')
            )
        admin_engine.dispose()
