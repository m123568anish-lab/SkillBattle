from __future__ import annotations

import ast
import hashlib
import json
import os
import re
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import Request, urlopen

from alembic.config import Config
from alembic.script import ScriptDirectory
from sqlalchemy import Connection, inspect, text
from sqlalchemy.engine import URL, make_url
from sqlalchemy.exc import ArgumentError

from app.database.migration_infrastructure.epoch_state import (
    EpochControlStateError,
    assert_legacy_runner_allowed,
)
from app.database.migration_state import (
    MigrationStateError,
    find_missing_applied_tables,
    find_pending_table_conflicts,
    inspect_migration_state,
)

EXPECTED_STAGING_BRANCH_NAME = "qubira-staging"
PLACEMENT_MIGRATION_REVISION = "f9a1b2c3d4e5"
PLACEMENT_MIGRATION_DOWN_REVISION = "d1f5a8e7c2b4"
PLACEMENT_TABLES = frozenset(
    {
        "placement_jobs",
        "placement_source_records",
        "placement_inventory_targets",
    }
)
PLACEMENT_QUESTION_COLUMNS = frozenset(
    {
        "source_url",
        "source_classification",
        "company",
        "role",
        "assessment_round",
        "question_kind",
        "topic",
        "subtopic",
        "original_publish_date",
        "license",
        "verification_status",
        "approval_status",
        "lifecycle_state",
        "duplicate_of_id",
        "failure_reasons",
        "canonical_hash",
        "reuse_permission",
    }
)
PLACEMENT_SCHEMA_INDEXES = {
    "questions": frozenset(
        {
            "ix_questions_source_classification",
            "ix_questions_company",
            "ix_questions_role",
            "ix_questions_assessment_round",
            "ix_questions_question_kind",
            "ix_questions_topic",
            "ix_questions_subtopic",
            "ix_questions_verification_status",
            "ix_questions_approval_status",
            "ix_questions_lifecycle_state",
            "ix_questions_duplicate_of_id",
            "ix_questions_canonical_hash",
        }
    ),
    "placement_jobs": frozenset(
        {
            "ix_placement_jobs_job_type",
            "ix_placement_jobs_status",
            "ix_placement_jobs_idempotency_key",
        }
    ),
    "placement_source_records": frozenset(
        {
            "ix_placement_source_records_company",
            "ix_placement_source_records_role",
            "ix_placement_source_records_source_url",
        }
    ),
    "placement_inventory_targets": frozenset(
        {
            "ix_placement_inventory_targets_company",
            "ix_placement_inventory_targets_difficulty",
            "ix_placement_inventory_targets_question_type",
            "ix_placement_inventory_targets_role",
            "ix_placement_inventory_targets_topic",
        }
    ),
}
_EXPECTED_STAGING_SCHEMA_DELTA = frozenset(
    {
        *(("add_table", table, table) for table in PLACEMENT_TABLES),
        *(("add_column", "questions", column) for column in PLACEMENT_QUESTION_COLUMNS),
        *(
            ("add_index", table, index_name)
            for table, index_names in PLACEMENT_SCHEMA_INDEXES.items()
            for index_name in index_names
        ),
        (
            "add_fk",
            "questions",
            "fk_questions_duplicate_of_id_questions",
        ),
    }
)
LEGACY_QUESTION_COLUMNS = frozenset(
    {"id", "question_type", "is_active", "is_validated"}
)
_ID_PATTERN = re.compile(r"^[A-Za-z0-9-]{1,128}$")
_BRANCH_ID_PATTERN = re.compile(r"^br-[A-Za-z0-9-]{1,124}$")
_DATABASE_IDENTITY_PATTERN = re.compile(r"^[A-Za-z0-9_][A-Za-z0-9_-]{0,127}$")
_REVISION_PATTERN = re.compile(r"^[A-Za-z0-9_-]{1,128}$")
_DESTRUCTIVE_SQL_PATTERN = re.compile(
    r"\b(?:DROP\s+(?:TABLE|INDEX|COLUMN|CONSTRAINT|SCHEMA)|TRUNCATE|DELETE\s+FROM)\b",
    re.IGNORECASE,
)
_DESTRUCTIVE_OPERATIONS = frozenset(
    {
        "drop_column",
        "drop_constraint",
        "drop_index",
        "drop_table",
        "drop_schema",
        "delete",
        "truncate",
    }
)
_REQUIRED_STAGING_SETTINGS = (
    "ENVIRONMENT",
    "EXPECTED_NEON_PROJECT_ID",
    "EXPECTED_NEON_BRANCH_ID",
    "EXPECTED_DATABASE_NAME",
    "EXPECTED_DATABASE_ROLE",
    "EXPECTED_CURRENT_MIGRATION_REVISION",
    "TARGET_MIGRATION_REVISION",
    "NEON_API_KEY",
    "DATABASE_URL",
    "MIGRATION_DATABASE_URL",
)
_PRODUCTION_MARKERS = re.compile(
    r"(?:^|[._-])(production|prod|main)(?:$|[._-])",
    re.IGNORECASE,
)


class StagingMigrationError(RuntimeError):
    """Raised when staging-only migration authorization or preflight fails."""


@dataclass(frozen=True)
class StagingMigrationAuthorization:
    project_id: str
    branch_id: str
    database_name: str
    database_role: str
    expected_current_revision: str
    target_revision: str
    neon_api_key: str = field(repr=False)
    database_url: URL = field(repr=False)
    approved: bool


@dataclass(frozen=True)
class StagingMigrationPreflight:
    report: dict[str, Any]
    question_counts: tuple[tuple[str, bool, bool, int], ...]
    legacy_question_fingerprint: str = field(repr=False)


def _required_value(name: str, environ: dict[str, str]) -> str:
    value = environ.get(name, "").strip()
    if not value:
        raise StagingMigrationError(f"Required staging migration setting {name} is missing.")
    return value


def validate_staging_configuration(
    environ: dict[str, str] | None = None,
) -> None:
    """Validate staging settings without opening a database connection.

    Only setting names are included in missing-setting errors. Values are
    validated later without ever being logged or returned in an error message.
    """
    values = os.environ if environ is None else environ
    if values.get("ENVIRONMENT", "").strip().casefold() != "staging":
        raise StagingMigrationError(
            "Staging migrations require ENVIRONMENT=staging explicitly."
        )

    if values.get("EXPECTED_MIGRATION_REVISION", "").strip():
        raise StagingMigrationError(
            "EXPECTED_MIGRATION_REVISION is ambiguous and unsupported; use "
            "EXPECTED_CURRENT_MIGRATION_REVISION and TARGET_MIGRATION_REVISION."
        )

    missing = [
        name
        for name in _REQUIRED_STAGING_SETTINGS
        if not values.get(name, "").strip()
    ]
    if missing:
        raise StagingMigrationError(
            "Missing required staging migration settings: "
            + ", ".join(missing)
        )


def load_staging_migration_authorization(
    environ: dict[str, str] | None = None,
) -> StagingMigrationAuthorization:
    values = os.environ if environ is None else environ
    validate_staging_configuration(values)

    project_id = _required_value("EXPECTED_NEON_PROJECT_ID", values)
    branch_id = _required_value("EXPECTED_NEON_BRANCH_ID", values)
    database_name = _required_value("EXPECTED_DATABASE_NAME", values)
    database_role = _required_value("EXPECTED_DATABASE_ROLE", values)
    expected_current_revision = _required_value(
        "EXPECTED_CURRENT_MIGRATION_REVISION", values
    )
    target_revision = _required_value("TARGET_MIGRATION_REVISION", values)
    neon_api_key = _required_value("NEON_API_KEY", values)
    migration_url = _required_value("MIGRATION_DATABASE_URL", values)

    if not _ID_PATTERN.fullmatch(project_id):
        raise StagingMigrationError("EXPECTED_NEON_PROJECT_ID has an invalid format.")
    if not _BRANCH_ID_PATTERN.fullmatch(branch_id):
        raise StagingMigrationError("EXPECTED_NEON_BRANCH_ID has an invalid format.")
    if not _DATABASE_IDENTITY_PATTERN.fullmatch(
        database_name
    ) or not _DATABASE_IDENTITY_PATTERN.fullmatch(database_role):
        raise StagingMigrationError("Expected database identity settings have an invalid format.")
    if not _REVISION_PATTERN.fullmatch(expected_current_revision):
        raise StagingMigrationError(
            "EXPECTED_CURRENT_MIGRATION_REVISION has an invalid format."
        )
    if not _REVISION_PATTERN.fullmatch(target_revision):
        raise StagingMigrationError("TARGET_MIGRATION_REVISION has an invalid format.")
    if target_revision != PLACEMENT_MIGRATION_REVISION:
        raise StagingMigrationError(
            "The authorized target must be the reviewed placement migration revision "
            f"{PLACEMENT_MIGRATION_REVISION}."
        )

    if migration_url.startswith("postgres://"):
        migration_url = migration_url.replace("postgres://", "postgresql://", 1)
    try:
        database_url = make_url(migration_url)
    except (ArgumentError, ValueError) as error:
        raise StagingMigrationError("MIGRATION_DATABASE_URL is not a valid database URL.") from error
    if database_url.get_backend_name() != "postgresql":
        raise StagingMigrationError("Staging migrations require PostgreSQL.")
    if database_url.drivername in {"postgresql", "postgresql+psycopg2"}:
        database_url = database_url.set(drivername="postgresql+psycopg")
    elif database_url.drivername != "postgresql+psycopg":
        raise StagingMigrationError(
            "MIGRATION_DATABASE_URL must use the synchronous psycopg driver."
        )
    host = (database_url.host or "").casefold()
    if not host or "-pooler" in host:
        raise StagingMigrationError(
            "Staging migrations require a direct, unpooled PostgreSQL endpoint."
        )
    if _PRODUCTION_MARKERS.search(host) or _PRODUCTION_MARKERS.search(
        database_url.database or ""
    ):
        raise StagingMigrationError(
            "MIGRATION_DATABASE_URL appears to target a production-like database."
        )
    if database_url.port not in (None, 5432):
        raise StagingMigrationError(
            "Staging migrations require the verified Neon PostgreSQL endpoint port."
        )
    if database_url.database != database_name:
        raise StagingMigrationError(
            "MIGRATION_DATABASE_URL does not match EXPECTED_DATABASE_NAME."
        )
    if database_url.username != database_role:
        raise StagingMigrationError(
            "MIGRATION_DATABASE_URL does not match EXPECTED_DATABASE_ROLE."
        )

    application_url_value = values.get("DATABASE_URL", "").strip()
    if application_url_value.startswith("postgres://"):
        application_url_value = application_url_value.replace(
            "postgres://", "postgresql://", 1
        )
    try:
        application_url = make_url(application_url_value)
    except (ArgumentError, ValueError) as error:
        raise StagingMigrationError("DATABASE_URL is not a valid database URL.") from error
    if application_url.get_backend_name() != "postgresql":
        raise StagingMigrationError(
            "Staging preflight requires a PostgreSQL DATABASE_URL."
        )
    application_host = (application_url.host or "").casefold().replace(
        "-pooler.", "."
    )
    if _PRODUCTION_MARKERS.search(application_host) or _PRODUCTION_MARKERS.search(
        application_url.database or ""
    ):
        raise StagingMigrationError(
            "DATABASE_URL appears to target a production-like database."
        )
    if (
        application_host != host.replace("-pooler.", ".")
        or (application_url.port or 5432) != (database_url.port or 5432)
        or application_url.database != database_name
        or application_url.username != database_role
    ):
        raise StagingMigrationError(
            "DATABASE_URL and MIGRATION_DATABASE_URL do not identify the same staging database."
        )

    approval = values.get("STAGING_MIGRATION_APPROVED", "").strip().casefold()
    if approval not in {"", "0", "1", "false", "true", "no", "yes"}:
        raise StagingMigrationError(
            "STAGING_MIGRATION_APPROVED must be an explicit boolean value."
        )

    return StagingMigrationAuthorization(
        project_id=project_id,
        branch_id=branch_id,
        database_name=database_name,
        database_role=database_role,
        expected_current_revision=expected_current_revision,
        target_revision=target_revision,
        neon_api_key=neon_api_key,
        database_url=database_url,
        approved=approval in {"1", "true", "yes"},
    )


def validate_staging_revision_contract(
    script: ScriptDirectory,
    expected_current_revision: str,
    target_revision: str,
) -> None:
    """Verify the configured current revision and target against the local graph."""
    if target_revision != PLACEMENT_MIGRATION_REVISION:
        raise StagingMigrationError(
            "TARGET_MIGRATION_REVISION must be the reviewed placement revision "
            f"{PLACEMENT_MIGRATION_REVISION}."
        )
    try:
        current = script.get_revision(expected_current_revision)
    except Exception as error:
        raise StagingMigrationError(
            "EXPECTED_CURRENT_MIGRATION_REVISION is not in the repository graph."
        ) from error
    try:
        target = script.get_revision(target_revision)
    except Exception as error:
        raise StagingMigrationError(
            "TARGET_MIGRATION_REVISION is not in the repository graph."
        ) from error
    if current is None:
        raise StagingMigrationError(
            "EXPECTED_CURRENT_MIGRATION_REVISION is not in the repository graph."
        )
    if target is None or target.revision != PLACEMENT_MIGRATION_REVISION:
        raise StagingMigrationError(
            "TARGET_MIGRATION_REVISION is not the reviewed placement migration."
        )
    heads = script.get_heads()
    if heads != [target_revision]:
        raise StagingMigrationError(
            "The placement target is ambiguous: the legacy graph must have exactly "
            f"one head at {target_revision}."
        )
    try:
        path = list(script.iterate_revisions(target_revision, "base"))
    except Exception as error:
        raise StagingMigrationError(
            "TARGET_MIGRATION_REVISION is not reachable from "
            "EXPECTED_CURRENT_MIGRATION_REVISION."
        ) from error
    reachable_revisions = {revision.revision for revision in path}
    if target_revision not in reachable_revisions or expected_current_revision not in reachable_revisions:
        raise StagingMigrationError(
            "TARGET_MIGRATION_REVISION is not reachable from "
            "EXPECTED_CURRENT_MIGRATION_REVISION."
        )
    if target.down_revision != expected_current_revision:
        raise StagingMigrationError(
            "The reviewed placement target must directly descend from "
            "EXPECTED_CURRENT_MIGRATION_REVISION; the configured graph path is "
            "not the reviewed one-step upgrade."
        )


def assert_expected_current_revision(
    actual_revision: str | None,
    expected_current_revision: str,
) -> None:
    if actual_revision != expected_current_revision:
        raise StagingMigrationError(
            "Actual staging revision does not match "
            "EXPECTED_CURRENT_MIGRATION_REVISION."
        )


def _neon_api_json(path: str, api_key: str) -> dict[str, Any]:
    request = Request(
        f"https://console.neon.tech/api/v2{path}",
        headers={
            "Authorization": f"Bearer {api_key}",
            "Accept": "application/json",
        },
        method="GET",
    )
    try:
        with urlopen(request, timeout=10) as response:
            payload = response.read(1_000_001)
    except HTTPError as error:
        raise StagingMigrationError(
            f"Neon read-only identity check failed with HTTP {error.code}."
        ) from None
    except (URLError, TimeoutError, OSError):
        raise StagingMigrationError(
            "Neon read-only identity check could not reach the API."
        ) from None

    if len(payload) > 1_000_000:
        raise StagingMigrationError("Neon identity response exceeded the safe size limit.")
    try:
        decoded = json.loads(payload)
    except (UnicodeDecodeError, json.JSONDecodeError):
        raise StagingMigrationError("Neon identity API returned an invalid response.") from None
    if not isinstance(decoded, dict):
        raise StagingMigrationError("Neon identity API returned an unexpected response.")
    return decoded


def verify_neon_staging_branch(
    authorization: StagingMigrationAuthorization,
) -> dict[str, Any]:
    project = quote(authorization.project_id, safe="")
    branch_id = quote(authorization.branch_id, safe="")
    branch_response = _neon_api_json(
        f"/projects/{project}/branches/{branch_id}",
        authorization.neon_api_key,
    )
    branch = branch_response.get("branch")
    if not isinstance(branch, dict):
        raise StagingMigrationError("Neon did not return the expected staging branch.")

    if (
        branch.get("id") != authorization.branch_id
        or branch.get("project_id") != authorization.project_id
    ):
        raise StagingMigrationError(
            "Neon branch identity does not match the explicitly expected project and branch."
        )
    branch_name = branch.get("name")
    if (
        not isinstance(branch_name, str)
        or branch_name.casefold() != EXPECTED_STAGING_BRANCH_NAME
        or branch_name.casefold() in {"production", "main"}
        or branch.get("default") is not False
        or branch.get("current_state") != "ready"
    ):
        raise StagingMigrationError(
            "The expected branch is not a ready, non-default qubira-staging branch."
        )

    endpoints_response = _neon_api_json(
        f"/projects/{project}/branches/{branch_id}/endpoints",
        authorization.neon_api_key,
    )
    endpoints = endpoints_response.get("endpoints")
    if not isinstance(endpoints, list):
        raise StagingMigrationError("Neon did not return the expected branch endpoints.")
    write_endpoints = [
        endpoint
        for endpoint in endpoints
        if isinstance(endpoint, dict) and endpoint.get("type") == "read_write"
    ]
    configured_host = (authorization.database_url.host or "").casefold()
    matches = [
        endpoint
        for endpoint in write_endpoints
        if endpoint.get("project_id") == authorization.project_id
        and endpoint.get("branch_id") == authorization.branch_id
        and isinstance(endpoint.get("host"), str)
        and endpoint["host"].casefold() == configured_host
        and "-pooler" not in endpoint["host"].casefold()
        and endpoint.get("disabled") is False
    ]
    if len(write_endpoints) != 1 or len(matches) != 1:
        raise StagingMigrationError(
            "The direct migration endpoint is not the unique read-write endpoint "
            "for the expected staging branch."
        )

    return {
        "project_id": authorization.project_id,
        "branch_id": authorization.branch_id,
        "branch_name": EXPECTED_STAGING_BRANCH_NAME,
        "endpoint_verified": True,
    }


def _destructive_operations_in_function(
    revision_path: str,
    function_name: str,
) -> tuple[str, ...]:
    try:
        source = Path(revision_path).read_text(encoding="utf-8")
        tree = ast.parse(source, filename=revision_path)
    except (OSError, SyntaxError) as error:
        raise StagingMigrationError(
            "The authorized migration source could not be inspected."
        ) from error

    upgrade = next(
        (
            node
            for node in tree.body
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef))
            and node.name == function_name
        ),
        None,
    )
    if upgrade is None:
        raise StagingMigrationError(
            f"The authorized migration has no {function_name} function."
        )

    operations: set[str] = set()
    for node in ast.walk(upgrade):
        if isinstance(node, ast.Call):
            operation = (
                node.func.attr
                if isinstance(node.func, ast.Attribute)
                else ""
            )
            if operation in _DESTRUCTIVE_OPERATIONS:
                operations.add(operation)
        if isinstance(node, ast.Constant) and isinstance(node.value, str):
            if _DESTRUCTIVE_SQL_PATTERN.search(node.value):
                operations.add("destructive_sql")
    return tuple(sorted(operations))


def _assert_non_destructive_upgrade(revision_path: str) -> None:
    operations = _destructive_operations_in_function(revision_path, "upgrade")
    if operations:
        raise StagingMigrationError(
            "The authorized migration upgrade contains destructive operations: "
            + ", ".join(operations)
        )


def _question_counts(connection: Connection) -> tuple[tuple[str, bool, bool, int], ...]:
    rows = connection.execute(
        text(
            "SELECT COALESCE(NULLIF(lower(trim(question_type)), ''), '<blank>'), "
            "is_active, is_validated, COUNT(*) "
            "FROM questions "
            "GROUP BY 1, 2, 3 "
            "ORDER BY 1, 2, 3"
        )
    ).all()
    return tuple(
        (str(question_type), bool(is_active), bool(is_validated), int(count))
        for question_type, is_active, is_validated, count in rows
    )


def _legacy_question_data_fingerprint(connection: Connection) -> str:
    if connection.dialect.name != "postgresql":
        raise StagingMigrationError(
            "Staging question-data preservation checks require PostgreSQL."
        )

    batches = connection.execute(
        text(
            "WITH numbered_questions AS ("
            "SELECT row_number() OVER (ORDER BY question_row.id) AS row_position, "
            "md5((to_jsonb(question_row) - CAST(:excluded_columns AS text[]))::text) "
            "AS row_hash FROM questions AS question_row"
            "), batch_hashes AS ("
            "SELECT ((row_position - 1) / 1000) AS batch_number, "
            "COUNT(*) AS row_count, "
            "md5(string_agg(row_hash, '' ORDER BY row_position)) AS batch_hash "
            "FROM numbered_questions "
            "GROUP BY ((row_position - 1) / 1000)"
            ") SELECT batch_number, row_count, batch_hash "
            "FROM batch_hashes ORDER BY batch_number"
        ),
        {"excluded_columns": sorted(PLACEMENT_QUESTION_COLUMNS)},
    ).all()
    fingerprint = hashlib.sha256()
    for batch_number, row_count, batch_hash in batches:
        fingerprint.update(
            f"{int(batch_number)}:{int(row_count)}:{batch_hash}\n".encode("utf-8")
        )
    return fingerprint.hexdigest()


def validate_staging_schema_delta(
    differences: list[dict[str, object]],
) -> dict[str, Any]:
    signatures: list[tuple[str, str, str]] = []
    for difference in differences:
        operation = str(difference.get("operation", ""))
        table = str(difference.get("table", ""))
        object_name = (
            difference.get("column")
            if operation == "add_column"
            else difference.get("name") or table
        )
        signatures.append((operation, table, str(object_name or "")))

    observed = set(signatures)
    missing = sorted(_EXPECTED_STAGING_SCHEMA_DELTA - observed)
    unexpected = sorted(observed - _EXPECTED_STAGING_SCHEMA_DELTA)
    duplicates = sorted(
        signature
        for signature, count in Counter(signatures).items()
        if count > 1
    )
    if (
        len(signatures) != len(_EXPECTED_STAGING_SCHEMA_DELTA)
        or missing
        or unexpected
        or duplicates
    ):
        operations = dict(sorted(Counter(item[0] for item in signatures).items()))
        raise StagingMigrationError(
            "Staging schema delta does not match the reviewed placement migration "
            f"(expected 44 exact differences; found {len(signatures)} with "
            f"operations {operations}; missing={missing}; unexpected={unexpected}; "
            f"duplicates={duplicates})."
        )

    return {
        "difference_count": len(signatures),
        "operations": dict(sorted(Counter(item[0] for item in signatures).items())),
        "matches_reviewed_target": True,
    }


def build_staging_preflight(
    connection: Connection,
    authorization: StagingMigrationAuthorization,
    script: ScriptDirectory,
    *,
    expected_schema: str = "public",
    strict_schema_delta: bool = False,
) -> StagingMigrationPreflight:
    connection.exec_driver_sql("SET TRANSACTION READ ONLY")
    database_name, database_role, current_schema, is_replica = connection.execute(
        text(
            "SELECT current_database(), current_user, current_schema(), "
            "pg_is_in_recovery()"
        )
    ).one()
    if (
        database_name != authorization.database_name
        or database_role != authorization.database_role
        or current_schema != expected_schema
        or is_replica
    ):
        raise StagingMigrationError(
            "Connected PostgreSQL identity does not match the expected writable staging database."
        )

    try:
        state = inspect_migration_state(connection, script)
        assert_legacy_runner_allowed(set(state.table_names))
    except (EpochControlStateError, MigrationStateError) as error:
        raise StagingMigrationError(
            f"Migration state or epoch-control preflight refused: {error}"
        ) from error

    assert_expected_current_revision(
        state.current_revision,
        authorization.expected_current_revision,
    )
    if state.expected_head != authorization.target_revision:
        raise StagingMigrationError(
            "The repository migration head does not match TARGET_MIGRATION_REVISION."
        )
    validate_staging_revision_contract(
        script,
        authorization.expected_current_revision,
        authorization.target_revision,
    )
    target = script.get_revision(authorization.target_revision)
    _assert_non_destructive_upgrade(target.path)
    downgrade_operations = _destructive_operations_in_function(
        target.path,
        "downgrade",
    )

    inspector = inspect(connection)
    if "questions" not in state.table_names:
        raise StagingMigrationError("Expected legacy questions table is missing.")
    question_columns = {
        column["name"] for column in inspector.get_columns("questions")
    }
    if not LEGACY_QUESTION_COLUMNS <= question_columns:
        raise StagingMigrationError(
            "The legacy questions table does not match the reviewed source schema."
        )
    if PLACEMENT_QUESTION_COLUMNS & question_columns:
        raise StagingMigrationError(
            "Placement question columns already exist before the expected migration."
        )
    if PLACEMENT_TABLES & set(state.table_names):
        raise StagingMigrationError(
            "Placement tables already exist before the expected migration."
        )

    counts = _question_counts(connection)
    legacy_question_fingerprint = _legacy_question_data_fingerprint(connection)
    schema_delta: dict[str, Any] | None = None
    schema_differences: list[dict[str, object]] = []
    if strict_schema_delta:
        try:
            missing_applied_tables = find_missing_applied_tables(script, state)
            pending_table_conflicts = find_pending_table_conflicts(script, state)
        except MigrationStateError as error:
            raise StagingMigrationError(
                "Migration ancestry could not be verified against the staging schema."
            ) from error
        if missing_applied_tables or pending_table_conflicts:
            raise StagingMigrationError(
                "Staging migration state has table conflicts "
                f"(missing applied tables={list(missing_applied_tables)}; "
                f"pending conflicts={list(pending_table_conflicts)})."
            )

        from app.database.migration_preflight import compare_model_schema

        schema_differences = compare_model_schema(connection)
        schema_delta = validate_staging_schema_delta(schema_differences)

    report: dict[str, Any] = {
        "environment": "staging",
        "project_id": authorization.project_id,
        "branch_id": authorization.branch_id,
        "branch_name": EXPECTED_STAGING_BRANCH_NAME,
        "database": database_name,
        "database_role": database_role,
        "direct_endpoint_verified": True,
        "current_revision": state.current_revision,
        "target_revision": authorization.target_revision,
        "legacy_question_counts": [
            {
                "question_type": kind,
                "active": active,
                "validated": validated,
                "count": count,
            }
            for kind, active, validated, count in counts
        ],
        "placement_tables_absent": True,
        "placement_columns_absent": True,
        "legacy_question_data_fingerprint_captured": True,
        "upgrade_destructive_operations": [],
        "downgrade_destructive_operations": list(downgrade_operations),
        "read_only": True,
        "execution_approved": authorization.approved,
    }
    if schema_delta is not None:
        report["schema_delta"] = schema_delta
        report["schema_differences"] = [
            {
                key: difference[key]
                for key in ("operation", "table", "column", "name", "object_id")
                if difference.get(key) is not None
            }
            for difference in schema_differences
        ]
    return StagingMigrationPreflight(
        report=report,
        question_counts=counts,
        legacy_question_fingerprint=legacy_question_fingerprint,
    )


def verify_staging_postflight(
    connection: Connection,
    authorization: StagingMigrationAuthorization,
    script: ScriptDirectory,
    preflight: StagingMigrationPreflight,
    *,
    expected_schema: str = "public",
    verify_model_schema: bool = True,
) -> dict[str, Any]:
    connection.exec_driver_sql("SET TRANSACTION READ ONLY")
    database_name, database_role, current_schema, is_replica = connection.execute(
        text(
            "SELECT current_database(), current_user, current_schema(), "
            "pg_is_in_recovery()"
        )
    ).one()
    if (
        database_name != authorization.database_name
        or database_role != authorization.database_role
        or current_schema != expected_schema
        or is_replica
    ):
        raise StagingMigrationError(
            "Post-migration PostgreSQL identity differs from the verified staging target."
        )
    try:
        state = inspect_migration_state(connection, script)
        assert_legacy_runner_allowed(set(state.table_names))
    except (EpochControlStateError, MigrationStateError) as error:
        raise StagingMigrationError(
            "Post-migration revision verification failed."
        ) from error
    inspector = inspect(connection)
    tables = set(state.table_names)
    if (
        state.current_revision != authorization.target_revision
        or not PLACEMENT_TABLES <= tables
    ):
        raise StagingMigrationError(
            "Post-migration revision or placement table verification failed."
        )
    question_columns = {
        column["name"]
        for column in inspector.get_columns("questions", schema=expected_schema)
    }
    if not PLACEMENT_QUESTION_COLUMNS <= question_columns:
        raise StagingMigrationError(
            "Post-migration placement question columns are incomplete."
        )
    schema_difference_count: int | None = None
    if verify_model_schema:
        from app.database.migration_preflight import compare_model_schema

        schema_differences = compare_model_schema(connection)
        if schema_differences:
            raise StagingMigrationError(
                "Post-migration schema differs from the application models "
                f"({len(schema_differences)} unexpected difference(s))."
            )
        schema_difference_count = 0
    missing_indexes = {
        table: sorted(
            expected_indexes
            - {
                index["name"]
                for index in inspector.get_indexes(table, schema=expected_schema)
            }
        )
        for table, expected_indexes in PLACEMENT_SCHEMA_INDEXES.items()
    }
    missing_indexes = {
        table: indexes
        for table, indexes in missing_indexes.items()
        if indexes
    }
    if missing_indexes:
        raise StagingMigrationError(
            f"Post-migration placement indexes are incomplete: {missing_indexes}."
        )
    foreign_keys = inspector.get_foreign_keys("questions", schema=expected_schema)
    matching_foreign_keys = [
        foreign_key
        for foreign_key in foreign_keys
        if foreign_key.get("name") == "fk_questions_duplicate_of_id_questions"
        and foreign_key.get("constrained_columns") == ["duplicate_of_id"]
        and foreign_key.get("referred_table") == "questions"
        and foreign_key.get("referred_columns") == ["id"]
        and (foreign_key.get("options") or {}).get("ondelete", "").upper()
        == "SET NULL"
    ]
    if len(matching_foreign_keys) != 1:
        raise StagingMigrationError(
            "Post-migration duplicate-question foreign key verification failed."
        )
    if _question_counts(connection) != preflight.question_counts:
        raise StagingMigrationError(
            "Legacy question type, active, or validation counts changed during migration."
        )
    if (
        _legacy_question_data_fingerprint(connection)
        != preflight.legacy_question_fingerprint
    ):
        raise StagingMigrationError(
            "Legacy question data changed during migration."
        )
    invalid_rows = connection.execute(
        text(
            "SELECT COUNT(*) FROM questions WHERE "
            "question_kind IS DISTINCT FROM "
            "COALESCE(NULLIF(lower(trim(question_type)), ''), 'mcq') "
            "OR verification_status IS DISTINCT FROM CASE "
            "WHEN is_active IS TRUE AND is_validated IS TRUE THEN 'approved' "
            "ELSE 'needs_review' END "
            "OR approval_status IS DISTINCT FROM CASE "
            "WHEN is_active IS TRUE AND is_validated IS TRUE THEN 'approved' "
            "ELSE 'needs_review' END "
            "OR lifecycle_state IS DISTINCT FROM CASE "
            "WHEN is_active IS TRUE AND is_validated IS TRUE THEN 'PUBLISHED' "
            "ELSE 'NEEDS_REVIEW' END"
        )
    ).scalar_one()
    if invalid_rows:
        raise StagingMigrationError(
            "Post-migration question provenance or approval backfill verification failed."
        )
    return {
        "current_revision": state.current_revision,
        "placement_tables_present": sorted(PLACEMENT_TABLES),
        "placement_question_columns_present": sorted(PLACEMENT_QUESTION_COLUMNS),
        "placement_indexes_present": {
            table: sorted(indexes)
            for table, indexes in PLACEMENT_SCHEMA_INDEXES.items()
        },
        "duplicate_question_foreign_key_present": True,
        "schema_difference_count": schema_difference_count,
        "legacy_question_counts_preserved": True,
        "legacy_question_data_preserved": True,
        "question_kind_and_approval_backfills_valid": True,
        "read_only": True,
    }
