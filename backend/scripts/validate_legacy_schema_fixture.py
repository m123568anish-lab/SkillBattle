from __future__ import annotations

import argparse
import logging
import os
import sys
import uuid
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from alembic.config import Config
from alembic.script import ScriptDirectory
from alembic.util.exc import CommandError
from sqlalchemy import text
from sqlalchemy.engine import make_url
from sqlalchemy.exc import SQLAlchemyError

from app.database.migration_infrastructure.migration_coordinator import (
    MigrationCoordinationError,
    acquire_postgresql_migration_ownership,
)
from app.database.migration_state import MigrationStateError
from app.database.staging_migration import (
    PLACEMENT_MIGRATION_DOWN_REVISION,
    PLACEMENT_MIGRATION_REVISION,
    StagingMigrationAuthorization,
    StagingMigrationError,
    build_staging_preflight,
    verify_staging_postflight,
)
from run_migrations import _run_migrations_on_connection
from scripts.legacy_schema_fixture import (
    EXPECTED_LEGACY_REVISION,
    FixtureError,
    _read_fixture,
    _verify_disposable_target,
)


EXPECTED_TARGET_HOST = "127.0.0.1"
EXPECTED_TARGET_DATABASE = "qubira_test_legacy"
EXPECTED_TARGET_USER = "qubira_test"


def _insert_synthetic_question(connection) -> None:
    if connection.execute(text("SELECT count(*) FROM questions")).scalar_one() != 0:
        raise FixtureError(
            "Schema-only fixture restore unexpectedly contains application rows."
        )

    connection.execute(
        text(
            "INSERT INTO public.questions ("
            "id, title, slug, description, difficulty, question_type, options, "
            "correct_option, buggy_code, fixed_code_reference, rubric, explanation, "
            "constraints, examples, hidden_test_cases, company_tags, topic_tags, "
            "skill_category, estimated_time_minutes, is_ai_generated, is_validated, "
            "is_active, created_at"
            ") VALUES ("
            ":id, :title, :slug, :description, :difficulty, :question_type, "
            "CAST(:options AS jsonb), :correct_option, :buggy_code, "
            ":fixed_code_reference, CAST(:rubric AS jsonb), :explanation, "
            ":constraints, CAST(:examples AS jsonb), "
            "CAST(:hidden_test_cases AS jsonb), "
            "CAST(:company_tags AS jsonb), CAST(:topic_tags AS jsonb), "
            ":skill_category, :estimated_time_minutes, "
            "false, true, true, CURRENT_TIMESTAMP"
            ")"
        ),
        {
            "id": 35000001,
            "title": "Synthetic legacy fixture acceptance row",
            "slug": f"legacy-fixture-acceptance-{uuid.uuid4().hex}",
            "description": "Synthetic row used only to verify migration preservation.",
            "difficulty": "easy",
            "question_type": "coding",
            "options": "[]",
            "correct_option": "",
            "buggy_code": "",
            "fixed_code_reference": "",
            "rubric": "{}",
            "explanation": "",
            "constraints": "",
            "examples": "[]",
            "hidden_test_cases": "[]",
            "company_tags": "[]",
            "topic_tags": "[]",
            "skill_category": "Problem Solving",
            "estimated_time_minutes": 5,
        },
    )


def validate_fixture(arguments: argparse.Namespace) -> None:
    phase = "fixture provenance"
    try:
        fixture_dir = Path(arguments.fixture_dir).expanduser().resolve()
        provenance, _ = _read_fixture(
            fixture_dir,
            expected_provenance_sha256=arguments.expected_provenance_sha256,
            expected_schema_sha256=arguments.expected_schema_sha256,
            expected_source_evidence_sha256=arguments.expected_source_evidence_sha256,
        )
        raw_url = os.environ.get("QUBIRA_TEST_POSTGRESQL_URL", "").strip()
        if not raw_url:
            raise FixtureError(
                "QUBIRA_TEST_POSTGRESQL_URL must identify the disposable target."
            )
        target_url = make_url(raw_url)
        if (
            target_url.host != EXPECTED_TARGET_HOST
            or int(target_url.port or 5432) != arguments.expected_target_port
            or target_url.database != EXPECTED_TARGET_DATABASE
            or target_url.username != EXPECTED_TARGET_USER
            or os.environ.get("QUBIRA_TEST_MODE") != "1"
            or os.environ.get("ENVIRONMENT", "").casefold() != "test"
        ):
            raise FixtureError(
                "Legacy acceptance target is not the explicitly approved "
                "disposable database."
            )
        _verify_disposable_target(
            target_url,
            expected_host=EXPECTED_TARGET_HOST,
            expected_port=arguments.expected_target_port,
            expected_database=EXPECTED_TARGET_DATABASE,
            expected_user=EXPECTED_TARGET_USER,
            source_server_version=provenance["source_server_version"],
            require_empty=False,
        )

        phase = "migration setup"
        config = Config(str(BACKEND_ROOT / "alembic.ini"))
        script = ScriptDirectory.from_config(config)
        if script.get_heads() != [PLACEMENT_MIGRATION_REVISION]:
            raise StagingMigrationError(
                "The reviewed legacy migration is no longer the sole repository head."
            )
        config.set_main_option(
            "sqlalchemy.url",
            target_url.render_as_string(hide_password=False).replace("%", "%%"),
        )
        authorization = StagingMigrationAuthorization(
            project_id="local-fixture-acceptance",
            branch_id="br-local-fixture-acceptance",
            database_name=EXPECTED_TARGET_DATABASE,
            database_role=EXPECTED_TARGET_USER,
            expected_current_revision=EXPECTED_LEGACY_REVISION,
            target_revision=PLACEMENT_MIGRATION_REVISION,
            neon_api_key="not-used-for-disposable-validation",
            database_url=target_url,
            approved=False,
        )
        with acquire_postgresql_migration_ownership(target_url) as ownership:
            connection = ownership.connection
            database, role, revision = connection.execute(
                text(
                    "SELECT current_database(), current_user, "
                    "(SELECT version_num FROM public.alembic_version)"
                )
            ).one()
            if (
                database != EXPECTED_TARGET_DATABASE
                or role != EXPECTED_TARGET_USER
                or revision != EXPECTED_LEGACY_REVISION
            ):
                raise FixtureError(
                    "Restored database identity or legacy revision is unexpected."
                )

            _insert_synthetic_question(connection)
            connection.commit()

            phase = "44-change preflight"
            logging.disable(logging.INFO)
            preflight = build_staging_preflight(
                connection,
                authorization,
                script,
                strict_schema_delta=True,
            )
            if preflight.report["schema_delta"]["difference_count"] != 44:
                raise StagingMigrationError(
                    "Legacy fixture did not produce exactly 44 reviewed changes."
                )
            connection.commit()

            config.attributes["connection"] = connection
            config.attributes["migration_ownership"] = ownership
            phase = "legacy upgrade"
            _run_migrations_on_connection(
                connection,
                config,
                script,
                ownership,
                {
                    "phase": phase,
                    "current_revision": PLACEMENT_MIGRATION_DOWN_REVISION,
                    "sqlalchemy_transaction_active": None,
                },
            )
            phase = "post-migration verification"
            connection.commit()
            postflight = verify_staging_postflight(
                connection,
                authorization,
                script,
                preflight,
            )
            if (
                postflight["schema_difference_count"] != 0
                or postflight["legacy_question_data_preserved"] is not True
            ):
                raise StagingMigrationError(
                    "Legacy upgrade postflight checks did not pass."
                )
            connection.commit()

            phase = "idempotency verification"
            _run_migrations_on_connection(
                connection,
                config,
                script,
                ownership,
                {
                    "phase": phase,
                    "current_revision": PLACEMENT_MIGRATION_REVISION,
                    "sqlalchemy_transaction_active": None,
                },
            )
            connection.commit()
            repeated_postflight = verify_staging_postflight(
                connection,
                authorization,
                script,
                preflight,
            )
            if (
                repeated_postflight["schema_difference_count"] != 0
                or repeated_postflight["legacy_question_data_preserved"] is not True
            ):
                raise StagingMigrationError(
                    "Repeated legacy upgrade changed the verified target."
                )
            connection.commit()

        print(
            "Legacy fixture acceptance passed: revision "
            f"{EXPECTED_LEGACY_REVISION} -> {PLACEMENT_MIGRATION_REVISION}; "
            "44 reviewed changes; 0 unexpected differences; synthetic row preserved; "
            "repeat migration is idempotent."
        )
    except (
        FixtureError,
        StagingMigrationError,
        MigrationCoordinationError,
        MigrationStateError,
        CommandError,
    ) as error:
        detail = str(error) if isinstance(error, FixtureError) else type(error).__name__
        print(
            f"Legacy fixture acceptance failed during {phase}: {detail}",
            file=sys.stderr,
        )
        raise SystemExit(1) from None
    except SQLAlchemyError as error:
        print(
            f"Legacy fixture acceptance failed during {phase} "
            f"({type(error).__name__}; database diagnostics suppressed).",
            file=sys.stderr,
        )
        raise SystemExit(1) from None


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description=(
            "Validate the reviewed legacy migration against a disposable "
            "restored fixture."
        )
    )
    parser.add_argument("--fixture-dir", required=True)
    parser.add_argument("--expected-provenance-sha256", required=True)
    parser.add_argument("--expected-schema-sha256", required=True)
    parser.add_argument("--expected-source-evidence-sha256")
    parser.add_argument("--expected-target-port", type=int, required=True)
    arguments = parser.parse_args(argv)
    validate_fixture(arguments)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
