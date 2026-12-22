from __future__ import annotations

import json
import os
import subprocess
import sys
import uuid
from collections import Counter
from datetime import datetime
from pathlib import Path
import time

import pytest
from alembic import command
from alembic.config import Config
from alembic.script import ScriptDirectory
from sqlalchemy import MetaData, Table, create_engine, inspect, select, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session
from sqlalchemy.pool import NullPool

from app.database import database as database_module
from app.database.migration_infrastructure.epoch_control import (
    EPOCH_AUDIT_TABLE,
    EpochTransitionState,
    epoch_control_snapshot,
)
from app.database.migration_infrastructure.epoch_state import CONTROL_TABLES
from app.database.migration_infrastructure.migration_coordinator import (
    acquire_postgresql_migration_ownership,
)
from app.database.migration_infrastructure.schema_manifest import build_schema_manifest
from app.database.migration_preflight import compare_epoch_model_schema
from app.database.migration_preflight import build_epoch_preflight_report
from app.models.battle.battle_participant import BattleParticipant
from app.models.battle.battle_result import BattleResult
from app.models.battle.battle_room import BattleRoom
from app.models.battle.battle_submission import BattleSubmission
from app.models.compiler import CodeSubmission
from app.models.placement_jobs import (
    PlacementInventoryTarget,
    PlacementJob,
    PlacementSourceRecord,
)
from app.models.problem import Problem
from app.models.problem_testcase import ProblemTestCase
from app.models.profile import Profile
from app.models.question import Question, UserSubmission
from app.models.user import User
from app.models.xp import XP, XPLedger
import run_migrations


BACKEND_ROOT = Path(__file__).resolve().parents[2]
_POSTGRESQL_TEST_URL = os.environ.get("QUBIRA_TEST_POSTGRESQL_URL", "")
_POSTGRESQL_TEST_URL_OBJ = (
    make_url(_POSTGRESQL_TEST_URL) if _POSTGRESQL_TEST_URL else None
)
_SAFE_TEST_TARGET = (
    _POSTGRESQL_TEST_URL_OBJ is not None
    and _POSTGRESQL_TEST_URL_OBJ.host in {"127.0.0.1", "localhost", "::1"}
    and (_POSTGRESQL_TEST_URL_OBJ.database or "").startswith("qubira_test_")
)

pytestmark = pytest.mark.skipif(
    not _SAFE_TEST_TARGET,
    reason="Requires a uniquely named loopback disposable PostgreSQL database.",
)


def test_epoch_fresh_install_is_coordinated_and_readiness_is_read_only(monkeypatch) -> None:
    assert _POSTGRESQL_TEST_URL_OBJ is not None
    database_name = f"qubira_test_epoch_{uuid.uuid4().hex}"
    admin_url = _POSTGRESQL_TEST_URL_OBJ.set(database="postgres")
    admin_engine = create_engine(admin_url, poolclass=NullPool)
    test_url = _POSTGRESQL_TEST_URL_OBJ.set(database=database_name)
    with admin_engine.connect().execution_options(isolation_level="AUTOCOMMIT") as connection:
        connection.execute(text(f'CREATE DATABASE "{database_name}"'))

    engine = create_engine(test_url, poolclass=NullPool)
    monkeypatch.setattr(database_module, "engine", engine)
    monkeypatch.setattr(run_migrations, "engine", engine)
    test_url_string = test_url.render_as_string(hide_password=False)
    monkeypatch.setattr(run_migrations.settings, "DATABASE_URL", test_url_string)
    monkeypatch.setattr(run_migrations.settings, "MIGRATION_DATABASE_URL", test_url_string)
    monkeypatch.setattr(run_migrations.settings, "ENVIRONMENT", "test")
    monkeypatch.setenv("QUBIRA_TEST_POSTGRESQL_URL", str(test_url))
    monkeypatch.setenv("QUBIRA_EPOCH_POSTGRESQL_TEST", "1")
    monkeypatch.setenv("QUBIRA_TEST_MODE", "1")

    try:
        assert engine.dialect.name == "postgresql"
        migration_url = run_migrations._migration_database_url()
        if migration_url != test_url:
            pytest.fail("Migration URL differs from the disposable test URL.")
        with engine.connect() as connection:
            server_version_num = int(
                connection.exec_driver_sql("SHOW server_version_num").scalar_one()
            )
            assert server_version_num // 10000 == 16 or server_version_num == 180006
            assert not inspect(connection).get_table_names()

        migration_result = run_migrations.run_migrations()
        if migration_result != 0:
            with acquire_postgresql_migration_ownership(test_url) as owner:
                differences = compare_epoch_model_schema(owner.connection)
                owner.connection.commit()
            pytest.fail(
                "Coordinated epoch fresh install failed; schema differences: "
                + json.dumps(differences, sort_keys=True, default=str)
            )

        epoch_config = Config(str(BACKEND_ROOT / "alembic_epoch.ini"))
        epoch_script = ScriptDirectory.from_config(epoch_config)
        assert len(epoch_script.get_heads()) == 1
        with acquire_postgresql_migration_ownership(test_url) as owner:
            names = set(inspect(owner.connection).get_table_names())
            assert "alembic_version" not in names
            assert "alembic_version_epoch" in names
            assert CONTROL_TABLES <= names
            revisions = owner.connection.execute(
                text("SELECT version_num FROM alembic_version_epoch")
            ).scalars().all()
            assert revisions == epoch_script.get_heads()
            snapshot = epoch_control_snapshot(owner.connection)
            assert snapshot["state"] is EpochTransitionState.VERIFIED
            assert snapshot["plan_digest"]
            assert snapshot["database_identity_digest"]
            assert len(
                owner.connection.execute(select(EPOCH_AUDIT_TABLE.c.event_id)).all()
            ) == 5
            before_manifest = build_schema_manifest(owner.connection)["sha256"]
            before_generation = snapshot["generation"]
            owner.connection.commit()

        report = build_epoch_preflight_report(engine)
        assert report["eligible_for_migration"] is True
        assert report["schema_difference_count"] == 0
        assert report["current_revision"] == epoch_script.get_heads()[0]

        with acquire_postgresql_migration_ownership(test_url) as owner:
            after_manifest = build_schema_manifest(owner.connection)["sha256"]
            after_snapshot = epoch_control_snapshot(owner.connection)
            assert after_manifest == before_manifest
            assert after_snapshot["generation"] == before_generation
            assert run_migrations.run_migrations() == 1
            assert epoch_control_snapshot(owner.connection)["generation"] == before_generation
            owner.connection.commit()

        assert run_migrations.run_migrations() == 0
        with acquire_postgresql_migration_ownership(test_url) as owner:
            assert epoch_control_snapshot(owner.connection)["generation"] == before_generation
            owner.connection.commit()

        environment = os.environ.copy()
        environment["QUBIRA_TEST_POSTGRESQL_URL"] = str(test_url)
        direct = subprocess.run(
            [
                sys.executable,
                "-m",
                "alembic",
                "-c",
                "alembic_epoch.ini",
                "upgrade",
                "head",
            ],
            cwd=BACKEND_ROOT,
            env=environment,
            capture_output=True,
            text=True,
            timeout=30,
            check=False,
        )
        assert direct.returncode != 0
        assert "active coordinated PostgreSQL lease" in direct.stderr
    finally:
        engine.dispose()
        with admin_engine.connect().execution_options(isolation_level="AUTOCOMMIT") as connection:
            connection.execute(text(f'DROP DATABASE "{database_name}"'))
        admin_engine.dispose()


@pytest.fixture
def epoch_reconciliation_database(monkeypatch):
    assert _POSTGRESQL_TEST_URL_OBJ is not None
    database_name = f"qubira_test_epoch_reconcile_{uuid.uuid4().hex}"
    admin_url = _POSTGRESQL_TEST_URL_OBJ.set(database="postgres")
    admin_engine = create_engine(admin_url, poolclass=NullPool)
    test_url = _POSTGRESQL_TEST_URL_OBJ.set(database=database_name)
    with admin_engine.connect().execution_options(isolation_level="AUTOCOMMIT") as connection:
        connection.execute(text(f'CREATE DATABASE "{database_name}"'))

    engine = create_engine(test_url, poolclass=NullPool)
    monkeypatch.setattr(database_module, "engine", engine)
    monkeypatch.setattr(run_migrations, "engine", engine)
    test_url_string = test_url.render_as_string(hide_password=False)
    monkeypatch.setattr(run_migrations.settings, "DATABASE_URL", test_url_string)
    monkeypatch.setattr(run_migrations.settings, "MIGRATION_DATABASE_URL", test_url_string)
    monkeypatch.setattr(run_migrations.settings, "ENVIRONMENT", "test")
    monkeypatch.setenv("QUBIRA_TEST_POSTGRESQL_URL", test_url_string)
    monkeypatch.setenv("QUBIRA_EPOCH_POSTGRESQL_TEST", "1")
    monkeypatch.setenv("QUBIRA_TEST_MODE", "1")

    original_upgrade = command.upgrade
    identifiers: dict[str, object] = {}

    def seed_at_epoch_baseline(config, target_revision) -> None:
        assert target_revision == "a61d4e8c2f90"
        original_upgrade(config, "094cdd2eab54")
        connection = config.attributes["connection"]
        connection.commit()

        user = User(
            id=str(uuid.uuid4()),
            username=f"epoch-{uuid.uuid4().hex[:12]}",
            full_name="Synthetic Epoch User",
            email=f"epoch-{uuid.uuid4().hex}@example.invalid",
            password_hash="synthetic-only",
            role="student",
            account_type="STUDENT",
        )
        problem = Problem(
            title=f"Epoch preservation {uuid.uuid4().hex[:8]}",
            slug=f"epoch-preservation-{uuid.uuid4().hex}",
            difficulty="easy",
            category="arrays",
            description="Synthetic persistence regression fixture.",
            input_format="one integer",
            output_format="one integer",
            constraints="1 <= n <= 10",
        )
        with Session(connection) as session:
            session.add_all([user, problem])
            session.flush()
            session.add(Profile(user_id=user.id))
            session.add(
                ProblemTestCase(
                    problem_id=problem.id,
                    input_data="1",
                    expected_output="1",
                )
            )
            session.add(
                CodeSubmission(
                    user_id=user.id,
                    problem_id=problem.id,
                    language="python",
                    source_code="print(1)",
                    verdict="Accepted",
                    passed_tests=1,
                    total_tests=1,
                )
            )
            question_table = Table(
                "questions",
                MetaData(),
                autoload_with=connection,
            )
            connection.execute(
                question_table.insert().values(
                    id=701,
                    title="Synthetic epoch question",
                    slug="synthetic-epoch-question",
                    description="Original question data to preserve.",
                    difficulty="easy",
                    question_type=" Coding ",
                    options=[],
                    correct_option="",
                    buggy_code="",
                    fixed_code_reference="",
                    rubric={},
                    explanation="",
                    constraints="",
                    examples=[],
                    hidden_test_cases=[],
                    company_tags=[],
                    topic_tags=[],
                    skill_category="Problem Solving",
                    estimated_time_minutes=5,
                    is_ai_generated=False,
                    is_validated=True,
                    is_active=True,
                    created_at=datetime(2026, 1, 1),
                )
            )
            session.add(
                UserSubmission(
                    user_id=user.id,
                    question_id=701,
                    language="python",
                    source_code="print(1)",
                    solved=True,
                    passed_tests=1,
                    total_tests=1,
                )
            )
            battle = BattleRoom(
                title="Synthetic epoch battle",
                difficulty="easy",
                creator_id=user.id,
                problem_id=problem.id,
            )
            session.add(battle)
            session.flush()
            session.add_all(
                [
                    BattleParticipant(battle_id=battle.id, user_id=user.id),
                    BattleSubmission(
                        battle_id=battle.id,
                        user_id=user.id,
                        question_id=701,
                        source_code="print(1)",
                        verdict="Accepted",
                        score=10,
                    ),
                    BattleResult(
                        battle_id=battle.id,
                        winner_id=user.id,
                        xp_earned=25,
                        winner_score=10,
                    ),
                    XP(user_id=user.id, total_xp=25),
                    XPLedger(
                        user_id=user.id,
                        amount=25,
                        source="battle",
                        reference_id=battle.id,
                    ),
                ]
            )
            session.flush()
            identifiers.update(user_id=user.id, problem_id=problem.id, battle_id=battle.id)
            session.commit()

        revision = connection.execute(
            text("SELECT version_num FROM alembic_version_epoch")
        ).scalar_one()
        assert revision == "094cdd2eab54"
        before_differences = compare_epoch_model_schema(connection)
        assert len(before_differences) == 44
        assert Counter(item["operation"] for item in before_differences) == Counter(
            {
                "add_table": 3,
                "add_column": 17,
                "add_index": 23,
                "add_fk": 1,
            }
        )
        connection.commit()
        original_upgrade(config, target_revision)

    monkeypatch.setattr(command, "upgrade", seed_at_epoch_baseline)

    try:
        assert run_migrations.run_migrations() == 0
        report = build_epoch_preflight_report(engine)
        assert report["eligible_for_migration"] is True
        assert report["schema_difference_count"] == 0
        assert report["current_revision"] == "a61d4e8c2f90"
        yield engine, identifiers
    finally:
        engine.dispose()
        with admin_engine.connect().execution_options(isolation_level="AUTOCOMMIT") as connection:
            connection.execute(text(f'DROP DATABASE "{database_name}"'))
        admin_engine.dispose()


def test_epoch_reconciliation_preserves_synthetic_records(
    epoch_reconciliation_database,
) -> None:
    engine, identifiers = epoch_reconciliation_database
    with Session(engine) as session:
        user = session.get(User, identifiers["user_id"])
        assert user is not None
        assert session.scalar(
            select(Profile).where(Profile.user_id == user.id)
        ) is not None
        problem = session.get(Problem, identifiers["problem_id"])
        assert problem is not None
        assert len(problem.test_cases) == 1
        assert len(problem.submissions) == 1

        question = session.get(Question, 701)
        assert question is not None
        assert question.title == "Synthetic epoch question"
        assert question.description == "Original question data to preserve."
        assert question.question_kind == "coding"
        assert question.verification_status == "approved"
        assert question.approval_status == "approved"
        assert question.lifecycle_state == "PUBLISHED"
        assert question.failure_reasons == []
        assert session.scalar(
            select(UserSubmission).where(UserSubmission.question_id == 701)
        ).solved is True


def test_epoch_auth_coding_battle_and_placement_models_persist(
    epoch_reconciliation_database,
) -> None:
    engine, identifiers = epoch_reconciliation_database
    with Session(engine) as session:
        session.add_all(
            [
                PlacementJob(
                    job_type="synthetic-test",
                    status="queued",
                    idempotency_key=f"epoch-{uuid.uuid4().hex}",
                    payload={"source": "synthetic"},
                    result={},
                ),
                PlacementSourceRecord(
                    source_url=f"https://example.invalid/{uuid.uuid4().hex}",
                ),
                PlacementInventoryTarget(
                    company="Synthetic",
                    role="Engineer",
                    topic="Arrays",
                ),
            ]
        )
        session.flush()
        assert session.scalar(select(PlacementJob)).idempotency_key
        assert session.scalar(select(PlacementSourceRecord)).source_url
        assert session.scalar(select(PlacementInventoryTarget)).company == "Synthetic"

        user = session.get(User, identifiers["user_id"])
        assert user is not None
        assert session.scalar(select(Profile).where(Profile.user_id == user.id))
        problem = session.get(Problem, identifiers["problem_id"])
        assert problem is not None
        assert len(problem.test_cases) == 1
        assert len(problem.submissions) == 1

        battle = session.get(BattleRoom, identifiers["battle_id"])
        assert battle is not None
        assert len(battle.participants) == 1
        assert len(battle.submissions) == 1
        assert battle.result is not None
        assert battle.result.xp_earned == 25
        assert session.scalar(select(XP).where(XP.user_id == user.id)).total_xp == 25
        assert session.scalar(
            select(XPLedger).where(XPLedger.user_id == user.id)
        ).amount == 25


def test_interrupted_epoch_attempt_is_not_retried_automatically(monkeypatch) -> None:
    if os.environ.get("QUBIRA_EPOCH_FAILURE_TEST") != "1":
        pytest.skip("This test requires its own empty disposable failure-test database.")

    assert _POSTGRESQL_TEST_URL_OBJ is not None
    execution_count = 0

    def fail_after_transactional_ddl(config, _revision):
        nonlocal execution_count
        execution_count += 1
        connection = config.attributes["connection"]
        connection.execute(text("CREATE TABLE epoch_failure_probe (id integer PRIMARY KEY)"))
        raise RuntimeError("injected transactional DDL failure")

    monkeypatch.setattr(run_migrations.command, "upgrade", fail_after_transactional_ddl)
    assert run_migrations.run_migrations() == 1
    with acquire_postgresql_migration_ownership(_POSTGRESQL_TEST_URL_OBJ) as owner:
        snapshot = epoch_control_snapshot(owner.connection)
        assert snapshot["state"] is EpochTransitionState.RECOVERY_REQUIRED
        names = set(inspect(owner.connection).get_table_names())
        assert "epoch_failure_probe" not in names
        assert "alembic_version_epoch" not in names
        generation = snapshot["generation"]
        owner.connection.commit()

    assert run_migrations.run_migrations() == 1
    assert execution_count == 1
    with acquire_postgresql_migration_ownership(_POSTGRESQL_TEST_URL_OBJ) as owner:
        snapshot = epoch_control_snapshot(owner.connection)
        assert snapshot["state"] is EpochTransitionState.RECOVERY_REQUIRED
        assert snapshot["generation"] == generation
        owner.connection.commit()


def test_process_termination_leaves_durable_intent_and_requires_recovery() -> None:
    if os.environ.get("QUBIRA_EPOCH_TERMINATION_TEST") != "1":
        pytest.skip("This test requires its own empty disposable termination-test database.")

    assert _POSTGRESQL_TEST_URL_OBJ is not None
    marker = Path(os.environ["QUBIRA_EPOCH_TERMINATION_MARKER"])
    environment = os.environ.copy()
    child_script = """
import os
import time
from pathlib import Path
import run_migrations

def block_during_upgrade(_config, _revision):
    Path(os.environ["QUBIRA_EPOCH_TERMINATION_MARKER"]).write_text("applying")
    while True:
        time.sleep(1)

run_migrations.command.upgrade = block_during_upgrade
run_migrations.run_migrations()
"""
    process = subprocess.Popen(
        [sys.executable, "-c", child_script],
        cwd=BACKEND_ROOT,
        env=environment,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    try:
        deadline = time.monotonic() + 30
        while time.monotonic() < deadline and not marker.exists():
            if process.poll() is not None:
                pytest.fail(f"Migration child exited before the applying checkpoint: {process.returncode}")
            time.sleep(0.1)
        assert marker.exists(), "Migration child did not reach the durable applying state."
        read_engine = create_engine(_POSTGRESQL_TEST_URL_OBJ, poolclass=NullPool)
        try:
            with read_engine.connect() as connection:
                state = connection.execute(
                    text("SELECT state FROM qubira_epoch_control WHERE singleton_id = 1")
                ).scalar_one()
                assert state == EpochTransitionState.APPLYING.value
        finally:
            read_engine.dispose()

        process.terminate()
        process.wait(timeout=10)
    finally:
        if process.poll() is None:
            process.kill()
            process.wait(timeout=10)
        marker.unlink(missing_ok=True)

    assert run_migrations.run_migrations() == 1
    with acquire_postgresql_migration_ownership(_POSTGRESQL_TEST_URL_OBJ) as owner:
        snapshot = epoch_control_snapshot(owner.connection)
        assert snapshot["state"] is EpochTransitionState.RECOVERY_REQUIRED
        names = set(inspect(owner.connection).get_table_names())
        assert "alembic_version_epoch" not in names
        assert not (names - set(CONTROL_TABLES))
        owner.connection.commit()


def test_committed_revision_with_failed_verification_requires_recovery(monkeypatch) -> None:
    if os.environ.get("QUBIRA_EPOCH_VERIFY_FAILURE_TEST") != "1":
        pytest.skip("This test requires its own empty disposable verification-test database.")

    assert _POSTGRESQL_TEST_URL_OBJ is not None
    upgrade = run_migrations.command.upgrade
    execution_count = 0

    def count_upgrade(config, revision):
        nonlocal execution_count
        execution_count += 1
        upgrade(config, revision)

    def reject_verification(*_args, **_kwargs):
        raise RuntimeError("injected post-commit verification failure")

    monkeypatch.setattr(run_migrations.command, "upgrade", count_upgrade)
    monkeypatch.setattr(run_migrations, "_verify_epoch_database", reject_verification)
    assert run_migrations.run_migrations() == 1
    with acquire_postgresql_migration_ownership(_POSTGRESQL_TEST_URL_OBJ) as owner:
        snapshot = epoch_control_snapshot(owner.connection)
        assert snapshot["state"] is EpochTransitionState.RECOVERY_REQUIRED
        assert owner.connection.execute(
            text("SELECT version_num FROM alembic_version_epoch")
        ).scalars().one()
        names = set(inspect(owner.connection).get_table_names())
        assert CONTROL_TABLES <= names
        assert "alembic_version" not in names
        generation = snapshot["generation"]
        owner.connection.commit()

    assert run_migrations.run_migrations() == 1
    assert execution_count == 1
    with acquire_postgresql_migration_ownership(_POSTGRESQL_TEST_URL_OBJ) as owner:
        snapshot = epoch_control_snapshot(owner.connection)
        assert snapshot["state"] is EpochTransitionState.RECOVERY_REQUIRED
        assert snapshot["generation"] == generation
        owner.connection.commit()
