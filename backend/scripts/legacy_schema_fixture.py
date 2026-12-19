from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.engine import URL, make_url
from sqlalchemy.exc import ArgumentError, SQLAlchemyError
from sqlalchemy.pool import NullPool

_BACKEND_ROOT = Path(__file__).resolve().parents[1]
_REPOSITORY_ROOT = _BACKEND_ROOT.parent


EXPECTED_LEGACY_REVISION = "d1f5a8e7c2b4"
FIXTURE_FORMAT_VERSION = 1
PREPARED_FIXTURE_FORMAT_VERSION = 2
SOURCE_EVIDENCE_FILENAME = "source-evidence.json"
_DATA_STATEMENT = re.compile(
    r"(?im)^\s*(?:--\s*Data for Name:|COPY\s+.+\s+FROM\s+stdin\s*;)"
)
_SECRET_VALUE = re.compile(
    r"(?i)(?:api[_-]?key|secret[_-]?key|password|token)"
    r"\s*(?:=\s*|\s+(?:SET\s+)?DEFAULT\s*)['\"][^'\"]{8,}['\"]"
)
_SHA256 = re.compile(r"^[0-9a-f]{64}$")
_LOOPBACK_HOSTS = {"127.0.0.1", "localhost", "::1"}


class FixtureError(RuntimeError):
    """Raised when a schema fixture fails its identity or safety checks."""


def _schema_manifest_functions():
    if str(_BACKEND_ROOT) not in sys.path:
        sys.path.insert(0, str(_BACKEND_ROOT))
    from app.database.migration_infrastructure.schema_manifest import (
        build_schema_manifest,
        manifest_fingerprint,
    )

    return build_schema_manifest, manifest_fingerprint


def _short_server_version(value: str) -> str:
    match = re.match(r"^(\d+\.\d+)", value)
    if match is None:
        raise FixtureError("PostgreSQL server version is not recognizable.")
    return match.group(1)


def _supported_server_version(value: str) -> bool:
    return value.startswith("16.") or value == "18.6"


def _postgres_url(raw_url: str, *, environment_variable: str) -> URL:
    if not raw_url.strip():
        raise FixtureError(f"{environment_variable} must be explicitly configured.")
    try:
        url = make_url(raw_url.strip())
    except ArgumentError as error:
        raise FixtureError(f"{environment_variable} is not a valid database URL.") from error
    if url.get_backend_name() != "postgresql":
        raise FixtureError("Schema fixtures require PostgreSQL.")
    if url.drivername in {"postgresql", "postgresql+psycopg2"}:
        url = url.set(drivername="postgresql+psycopg")
    if "-pooler" in (url.host or "").casefold():
        raise FixtureError("Schema fixture capture requires a direct, unpooled PostgreSQL URL.")
    return url


def _identity_digest(host: str, port: int, database: str, user: str) -> str:
    identity = {
        "host": host.casefold(),
        "port": port,
        "database": database,
        "user": user,
    }
    return hashlib.sha256(
        json.dumps(identity, sort_keys=True, separators=(",", ":")).encode("utf-8")
    ).hexdigest()


def _validate_explicit_identity(
    url: URL,
    *,
    expected_host: str,
    expected_port: int,
    expected_database: str,
    expected_user: str,
) -> None:
    actual = (
        (url.host or "").casefold(),
        int(url.port or 5432),
        url.database or "",
        url.username or "",
    )
    expected = (
        expected_host.casefold(),
        expected_port,
        expected_database,
        expected_user,
    )
    if actual != expected:
        raise FixtureError("Database URL does not match the explicitly approved identity.")


def _database_client_environment(url: URL, *, read_only: bool) -> dict[str, str]:
    secret_markers = ("PASSWORD", "TOKEN", "SECRET", "API_KEY", "DATABASE_URL")
    environment = {
        key: value
        for key, value in os.environ.items()
        if not key.upper().startswith("PG")
        and not any(marker in key.upper() for marker in secret_markers)
    }
    environment.update(
        {
            "PGHOST": url.host or "",
            "PGPORT": str(url.port or 5432),
            "PGUSER": url.username or "",
            "PGDATABASE": url.database or "",
        }
    )
    if url.password:
        environment["PGPASSWORD"] = url.password
    sslmode = url.query.get("sslmode")
    if isinstance(sslmode, str) and sslmode:
        environment["PGSSLMODE"] = sslmode
    if read_only:
        environment["PGOPTIONS"] = "-c default_transaction_read_only=on"
    return environment


def _schema_only_sql_is_safe(sql: str) -> bool:
    return not _DATA_STATEMENT.search(sql) and not _SECRET_VALUE.search(sql)


def _structural_manifest(manifest: dict[str, Any]) -> dict[str, Any]:
    normalized = json.loads(json.dumps(manifest, sort_keys=True, default=str))
    engine = normalized.get("engine")
    if isinstance(engine, dict):
        engine.pop("server_version", None)
    for section in (
        "schema_ownership",
        "object_ownership",
        "privileges",
        "default_privileges",
    ):
        normalized.pop(section, None)
    return normalized


def _run_client_tool(
    executable: str,
    arguments: list[str],
    *,
    environment: dict[str, str],
    output_path: Path | None = None,
) -> None:
    try:
        if output_path is None:
            result = subprocess.run(
                [executable, *arguments],
                env=environment,
                capture_output=True,
                timeout=300,
                check=False,
            )
        else:
            with output_path.open("wb") as output_file:
                result = subprocess.run(
                    [executable, *arguments],
                    env=environment,
                    stdout=output_file,
                    stderr=subprocess.PIPE,
                    timeout=300,
                    check=False,
                )
    except (OSError, subprocess.TimeoutExpired) as error:
        raise FixtureError(
            "PostgreSQL client utility failed to start or timed out; diagnostics were suppressed."
        ) from error
    if result.returncode != 0:
        raise FixtureError(
            "PostgreSQL client utility failed; connection details were suppressed."
        )


def _read_source_provenance(
    url: URL,
    *,
    expected_revision: str,
) -> tuple[dict[str, Any], str]:
    build_schema_manifest, manifest_fingerprint = _schema_manifest_functions()
    engine = create_engine(
        url,
        connect_args={"options": "-c default_transaction_read_only=on"},
        poolclass=NullPool,
    )
    try:
        with engine.connect() as connection:
            connection.exec_driver_sql("SET TRANSACTION READ ONLY")
            transaction_read_only = connection.exec_driver_sql(
                "SHOW transaction_read_only"
            ).scalar_one()
            database, user, server_version, schema = connection.execute(
                text(
                    "SELECT current_database(), current_user, "
                    "current_setting('server_version'), current_schema()"
                )
            ).one()
            if (
                transaction_read_only != "on"
                or database != url.database
                or user != url.username
                or schema != "public"
            ):
                raise FixtureError(
                    "Connected source identity or schema differs from the explicit request."
                )

            if "alembic_version" not in inspect(connection).get_table_names(
                schema="public"
            ):
                raise FixtureError("Source database has no legacy Alembic revision table.")
            revisions = connection.execute(
                text("SELECT version_num FROM public.alembic_version")
            ).scalars().all()
            if revisions != [expected_revision]:
                raise FixtureError(
                    "Source database revision does not match the explicitly required baseline."
                )

            manifest = _structural_manifest(
                build_schema_manifest(connection, schema="public")
            )
            server_version_short = _short_server_version(server_version)
            if not _supported_server_version(server_version_short):
                raise FixtureError(
                    "Only PostgreSQL 16 and 18.6 sources are supported for fixture capture."
                )
            provenance = {
                "format_version": FIXTURE_FORMAT_VERSION,
                "captured_at_utc": datetime.now(timezone.utc).isoformat(),
                "source_identity_sha256": _identity_digest(
                    url.host or "",
                    url.port or 5432,
                    database,
                    user,
                ),
                "source_server_version": server_version_short,
                "schema_name": "public",
                "legacy_revision": expected_revision,
                "contains_application_records": False,
                "contains_credentials": False,
                "schema_manifest": manifest,
                "schema_manifest_sha256": manifest_fingerprint(manifest),
            }
            connection.rollback()
            return provenance, server_version_short
    except SQLAlchemyError as error:
        raise FixtureError(
            "Read-only source inspection failed; database diagnostics were suppressed."
        ) from error
    finally:
        engine.dispose()


def capture_fixture(arguments: argparse.Namespace) -> None:
    url = _postgres_url(
        os.environ.get("QUBIRA_LEGACY_SOURCE_DATABASE_URL", ""),
        environment_variable="QUBIRA_LEGACY_SOURCE_DATABASE_URL",
    )
    _validate_explicit_identity(
        url,
        expected_host=arguments.expected_source_host,
        expected_port=arguments.expected_source_port,
        expected_database=arguments.expected_source_database,
        expected_user=arguments.expected_source_user,
    )
    if arguments.expected_revision != EXPECTED_LEGACY_REVISION:
        raise FixtureError("Only the reviewed d1f5a8e7c2b4 legacy baseline is supported.")

    output_dir = Path(arguments.output_dir).expanduser().resolve()
    if output_dir == _REPOSITORY_ROOT or _REPOSITORY_ROOT in output_dir.parents:
        raise FixtureError("Store schema fixtures outside the repository.")
    if output_dir.exists():
        raise FixtureError("Fixture output directory must not already exist.")

    pg_dump = shutil.which("pg_dump")
    if not pg_dump:
        raise FixtureError("pg_dump must be installed and available on PATH.")
    provenance, _server_version = _read_source_provenance(
        url,
        expected_revision=arguments.expected_revision,
    )
    output_dir.mkdir(parents=True, exist_ok=False)
    schema_path = output_dir / "schema.sql"
    provenance_path = output_dir / "provenance.json"
    try:
        _run_client_tool(
            pg_dump,
            [
                "--host",
                url.host or "",
                "--port",
                str(url.port or 5432),
                "--username",
                url.username or "",
                "--dbname",
                url.database or "",
                "--schema",
                "public",
                "--schema-only",
                "--no-owner",
                "--no-privileges",
                "--no-comments",
                "--no-security-labels",
                "--format=plain",
            ],
            environment=_database_client_environment(url, read_only=True),
            output_path=schema_path,
        )
        schema_sql = schema_path.read_text(encoding="utf-8")
        if not _schema_only_sql_is_safe(schema_sql):
            raise FixtureError(
                "Schema dump contains data statements or credential-like defaults."
            )
        provenance["schema_dump_sha256"] = hashlib.sha256(
            schema_path.read_bytes()
        ).hexdigest()
        provenance_path.write_text(
            json.dumps(provenance, indent=2, sort_keys=True) + "\n",
            encoding="utf-8",
        )
    except Exception:
        schema_path.unlink(missing_ok=True)
        provenance_path.unlink(missing_ok=True)
        output_dir.rmdir()
        raise

    print(f"Schema-only fixture created at: {output_dir}")
    print(f"Legacy revision verified: {provenance['legacy_revision']}")
    print(f"Schema fingerprint: {provenance['schema_manifest_sha256']}")
    print(f"Provenance digest: {_sha256_file(provenance_path)}")


def _sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _is_valid_port_number(value: object) -> bool:
    return isinstance(value, int) and not isinstance(value, bool) and 1 <= value <= 65535


def _read_original_source_evidence(
    evidence_path: Path,
    schema_path: Path,
    *,
    expected_source_evidence_sha256: str,
    expected_schema_sha256: str,
) -> tuple[dict[str, Any], str]:
    if not _SHA256.fullmatch(expected_source_evidence_sha256.lower()):
        raise FixtureError("An approved original source-evidence SHA-256 digest is required.")
    if not _SHA256.fullmatch(expected_schema_sha256.lower()):
        raise FixtureError("An independently approved schema SHA-256 digest is required.")
    if not evidence_path.is_file() or not schema_path.is_file():
        raise FixtureError("Original source evidence and schema.sql are both required.")

    evidence_bytes = evidence_path.read_bytes()
    schema_sha256 = _sha256_file(schema_path)
    if hashlib.sha256(evidence_bytes).hexdigest() != expected_source_evidence_sha256.lower():
        raise FixtureError("Original source-evidence digest does not match the approved digest.")
    if schema_sha256 != expected_schema_sha256.lower():
        raise FixtureError("Fixture schema digest does not match the approved digest.")

    try:
        evidence = json.loads(evidence_bytes.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        raise FixtureError("Original source evidence is unreadable or invalid JSON.") from error
    string_fields = (
        "project_id",
        "branch_id",
        "database_name",
        "branch",
        "observed_at",
        "db",
        "postgres",
        "definitions",
        "schema_sha256",
        "query",
        "scope",
    )
    if (
        not isinstance(evidence, dict)
        or any(not isinstance(evidence.get(field), str) for field in string_fields)
        or not isinstance(evidence.get("revisions"), list)
    ):
        raise FixtureError("Original source evidence does not match the observed Step 29 format.")
    if evidence["database_name"] != evidence["db"]:
        raise FixtureError("Original source evidence has conflicting database identifiers.")
    if evidence["revisions"] != [EXPECTED_LEGACY_REVISION]:
        raise FixtureError("Original source evidence does not identify the approved legacy revision.")
    if evidence["schema_sha256"].lower() != schema_sha256:
        raise FixtureError("Original source evidence schema digest differs from schema.sql.")

    versions = re.findall(
        r"(?<!\d)(\d+\.\d+(?:\.\d+)?)(?!\d)",
        evidence["postgres"],
    )
    if "16.16" not in versions:
        raise FixtureError(
            "Original source evidence does not verify PostgreSQL 16.16."
        )
    try:
        datetime.fromisoformat(evidence["observed_at"].replace("Z", "+00:00"))
    except ValueError as error:
        raise FixtureError("Original source evidence has an invalid observation timestamp.") from error

    return evidence, "16.16"


def _source_observed_metadata(
    evidence: dict[str, Any],
    *,
    source_evidence_sha256: str,
    schema_sha256: str,
    source_server_version: str,
) -> dict[str, Any]:
    return {
        "source_evidence_sha256": source_evidence_sha256,
        "schema_dump_sha256": schema_sha256,
        "source_server_version": source_server_version,
        "legacy_revision": evidence["revisions"][0],
        "observed_at": evidence["observed_at"],
        "project_id": evidence["project_id"],
        "branch_id": evidence["branch_id"],
        "branch": evidence["branch"],
        "database_name": evidence["database_name"],
        "source_connection_fields_not_present": [
            field
            for field in ("source_host", "source_port", "source_role")
            if field not in evidence
        ],
    }


def _read_fixture(
    fixture_dir: Path,
    *,
    expected_provenance_sha256: str,
    expected_schema_sha256: str,
    expected_source_evidence_sha256: str | None = None,
) -> tuple[dict[str, Any], Path]:
    _, manifest_fingerprint = _schema_manifest_functions()
    provenance_path = fixture_dir / "provenance.json"
    schema_path = fixture_dir / "schema.sql"
    if not provenance_path.is_file() or not schema_path.is_file():
        raise FixtureError("Fixture requires provenance.json and schema.sql.")
    if not _SHA256.fullmatch(expected_provenance_sha256.lower()):
        raise FixtureError("An out-of-band provenance SHA-256 digest is required.")
    if _sha256_file(provenance_path) != expected_provenance_sha256.lower():
        raise FixtureError("Fixture provenance digest does not match the approved digest.")
    if not _SHA256.fullmatch(expected_schema_sha256.lower()):
        raise FixtureError("An independently approved schema SHA-256 digest is required.")
    if _sha256_file(schema_path) != expected_schema_sha256.lower():
        raise FixtureError("Fixture schema digest does not match the approved digest.")

    try:
        provenance = json.loads(provenance_path.read_text(encoding="utf-8"))
    except (OSError, UnicodeDecodeError, json.JSONDecodeError) as error:
        raise FixtureError("Fixture provenance is unreadable or invalid JSON.") from error
    if not _schema_only_sql_is_safe(schema_path.read_text(encoding="utf-8")):
        raise FixtureError("Fixture SQL contains data statements or credential-like defaults.")

    if (
        isinstance(provenance, dict)
        and provenance.get("format_version") == PREPARED_FIXTURE_FORMAT_VERSION
    ):
        source_evidence_path = fixture_dir / SOURCE_EVIDENCE_FILENAME
        if expected_source_evidence_sha256 is None:
            raise FixtureError("An approved original source-evidence digest is required.")
        evidence, source_server_version = _read_original_source_evidence(
            source_evidence_path,
            schema_path,
            expected_source_evidence_sha256=expected_source_evidence_sha256,
            expected_schema_sha256=expected_schema_sha256,
        )
        observed_source = _source_observed_metadata(
            evidence,
            source_evidence_sha256=expected_source_evidence_sha256.lower(),
            schema_sha256=expected_schema_sha256.lower(),
            source_server_version=source_server_version,
        )
        reconstructed = provenance.get("local_reconstruction")
        if not isinstance(reconstructed, dict):
            raise FixtureError("Prepared provenance lacks locally reconstructed database metadata.")
        manifest = reconstructed.get("schema_manifest")
        manifest_sha256 = reconstructed.get("schema_manifest_sha256")
        identity = reconstructed.get("database_identity")
        if (
            provenance.get("source_observed") != observed_source
            or reconstructed.get("postgres_server_version") != source_server_version
            or reconstructed.get("schema_name") != "public"
            or reconstructed.get("legacy_revision") != EXPECTED_LEGACY_REVISION
            or reconstructed.get("contains_application_records") is not False
            or reconstructed.get("contains_credentials") is not False
            or not isinstance(manifest, dict)
            or not isinstance(manifest_sha256, str)
            or manifest_fingerprint(manifest) != manifest_sha256
            or not isinstance(identity, dict)
            or not isinstance(identity.get("host"), str)
            or identity.get("host") not in _LOOPBACK_HOSTS
            or not _is_valid_port_number(identity.get("port"))
            or identity.get("database") != "qubira_test_fixture_prepare"
            or identity.get("user") != "qubira_test"
            or identity.get("postgres_server_version") != source_server_version
        ):
            raise FixtureError("Prepared provenance does not match the verified source evidence and local restore.")
        return {
            "format_version": PREPARED_FIXTURE_FORMAT_VERSION,
            "schema_name": reconstructed["schema_name"],
            "legacy_revision": reconstructed["legacy_revision"],
            "source_server_version": reconstructed["postgres_server_version"],
            "contains_application_records": reconstructed["contains_application_records"],
            "contains_credentials": reconstructed["contains_credentials"],
            "schema_manifest": manifest,
            "schema_manifest_sha256": manifest_sha256,
            "schema_dump_sha256": expected_schema_sha256.lower(),
            "source_observed": observed_source,
        }, schema_path

    if (
        not isinstance(provenance, dict)
        or provenance.get("format_version") != FIXTURE_FORMAT_VERSION
        or provenance.get("schema_name") != "public"
        or provenance.get("legacy_revision") != EXPECTED_LEGACY_REVISION
        or provenance.get("contains_application_records") is not False
        or provenance.get("contains_credentials") is not False
        or not isinstance(provenance.get("source_server_version"), str)
        or not _supported_server_version(provenance["source_server_version"])
    ):
        raise FixtureError("Fixture provenance does not describe the supported schema-only baseline.")

    schema_sha256 = provenance.get("schema_dump_sha256")
    manifest = provenance.get("schema_manifest")
    manifest_sha256 = provenance.get("schema_manifest_sha256")
    source_identity_sha256 = provenance.get("source_identity_sha256")
    if (
        not isinstance(schema_sha256, str)
        or not _SHA256.fullmatch(schema_sha256)
        or _sha256_file(schema_path) != schema_sha256
        or not isinstance(source_identity_sha256, str)
        or not _SHA256.fullmatch(source_identity_sha256)
        or not isinstance(manifest, dict)
        or not isinstance(manifest_sha256, str)
        or manifest_fingerprint(manifest) != manifest_sha256
    ):
        raise FixtureError("Fixture schema or manifest fingerprint is invalid.")
    return provenance, schema_path


def _verify_disposable_target(
    url: URL,
    *,
    expected_host: str,
    expected_port: int,
    expected_database: str,
    expected_user: str,
    source_server_version: str,
    require_empty: bool = True,
) -> None:
    _validate_explicit_identity(
        url,
        expected_host=expected_host,
        expected_port=expected_port,
        expected_database=expected_database,
        expected_user=expected_user,
    )
    if (
        url.host not in _LOOPBACK_HOSTS
        or not (url.database or "").startswith("qubira_test_")
        or os.environ.get("QUBIRA_TEST_MODE") != "1"
        or os.environ.get("ENVIRONMENT", "").casefold() != "test"
    ):
        raise FixtureError(
            "Restore is restricted to an explicitly identified loopback qubira_test_ database."
        )

    engine = create_engine(url, poolclass=NullPool)
    try:
        with engine.connect() as connection:
            database, user, server_version = connection.execute(
                text(
                    "SELECT current_database(), current_user, "
                    "current_setting('server_version')"
                )
            ).one()
            actual_version = _short_server_version(server_version)
            if (
                database != expected_database
                or user != expected_user
                or                 not (
                    actual_version == source_server_version
                    if source_server_version == "16.16"
                    else actual_version.startswith("16.")
                    if source_server_version.startswith("16.")
                    else actual_version == source_server_version == "18.6"
                )
            ):
                raise FixtureError(
                    "Disposable target identity or PostgreSQL version does not match the fixture."
                )
            if require_empty:
                relation_count = connection.execute(
                    text(
                        "SELECT count(*) FROM pg_class AS c "
                        "JOIN pg_namespace AS n ON n.oid = c.relnamespace "
                        "WHERE n.nspname = 'public' "
                        "AND c.relkind IN ('r', 'p', 'v', 'm', 'S')"
                    )
                ).scalar_one()
                if relation_count != 0:
                    raise FixtureError("Disposable restore target must be empty.")
    except SQLAlchemyError as error:
        raise FixtureError(
            "Disposable target verification failed; database diagnostics were suppressed."
        ) from error
    finally:
        engine.dispose()


def restore_fixture(arguments: argparse.Namespace) -> None:
    build_schema_manifest, manifest_fingerprint = _schema_manifest_functions()
    fixture_dir = Path(arguments.fixture_dir).expanduser().resolve()
    provenance, schema_path = _read_fixture(
        fixture_dir,
        expected_provenance_sha256=arguments.expected_provenance_sha256,
        expected_schema_sha256=arguments.expected_schema_sha256,
        expected_source_evidence_sha256=arguments.expected_source_evidence_sha256,
    )
    url = _postgres_url(
        os.environ.get("QUBIRA_TEST_POSTGRESQL_URL", ""),
        environment_variable="QUBIRA_TEST_POSTGRESQL_URL",
    )
    _verify_disposable_target(
        url,
        expected_host=arguments.expected_target_host,
        expected_port=arguments.expected_target_port,
        expected_database=arguments.expected_target_database,
        expected_user=arguments.expected_target_user,
        source_server_version=provenance["source_server_version"],
    )

    psql = shutil.which("psql")
    if not psql:
        raise FixtureError("psql must be installed and available on PATH.")
    _run_client_tool(
        psql,
        ["-X", "-v", "ON_ERROR_STOP=1", "--single-transaction", "--file", str(schema_path)],
        environment=_database_client_environment(url, read_only=False),
    )

    engine = create_engine(url, poolclass=NullPool)
    try:
        with engine.connect() as connection:
            manifest = _structural_manifest(
                build_schema_manifest(connection, schema="public")
            )
            if manifest_fingerprint(manifest) != provenance["schema_manifest_sha256"]:
                raise FixtureError(
                    "Restored schema fingerprint differs from the verified source fixture."
                )
        with engine.begin() as connection:
            connection.execute(
                text(
                    "INSERT INTO public.alembic_version (version_num) "
                    "VALUES (:revision)"
                ),
                {"revision": provenance["legacy_revision"]},
            )
            revisions = connection.execute(
                text("SELECT version_num FROM public.alembic_version")
            ).scalars().all()
            if revisions != [EXPECTED_LEGACY_REVISION]:
                raise FixtureError("Restored legacy revision metadata failed verification.")
    except SQLAlchemyError as error:
        raise FixtureError(
            "Fixture restore verification failed; database diagnostics were suppressed."
        ) from error
    finally:
        engine.dispose()

    print(f"Schema-only fixture restored to verified disposable database: {url.database}")
    print(f"Legacy revision restored from verified provenance: {provenance['legacy_revision']}")
    print(f"Schema fingerprint: {provenance['schema_manifest_sha256']}")


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Acquire or restore a verified schema-only legacy database fixture."
    )
    subparsers = parser.add_subparsers(dest="command", required=True)

    capture = subparsers.add_parser("capture")
    capture.add_argument("--expected-source-host", required=True)
    capture.add_argument("--expected-source-port", type=int, required=True)
    capture.add_argument("--expected-source-database", required=True)
    capture.add_argument("--expected-source-user", required=True)
    capture.add_argument(
        "--expected-revision",
        default=EXPECTED_LEGACY_REVISION,
    )
    capture.add_argument("--output-dir", required=True)
    capture.set_defaults(handler=capture_fixture)

    restore = subparsers.add_parser("restore")
    restore.add_argument("--expected-provenance-sha256", required=True)
    restore.add_argument("--expected-schema-sha256", required=True)
    restore.add_argument("--expected-source-evidence-sha256")
    restore.add_argument("--expected-target-host", required=True)
    restore.add_argument("--expected-target-port", type=int, required=True)
    restore.add_argument("--expected-target-database", required=True)
    restore.add_argument("--expected-target-user", required=True)
    restore.add_argument("--fixture-dir", required=True)
    restore.set_defaults(handler=restore_fixture)
    return parser


def main(argv: list[str] | None = None) -> int:
    arguments = _parser().parse_args(argv)
    try:
        arguments.handler(arguments)
    except FixtureError as error:
        print(f"Fixture operation blocked: {error}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
