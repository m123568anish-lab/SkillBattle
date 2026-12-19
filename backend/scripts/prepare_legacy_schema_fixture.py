from __future__ import annotations

import argparse
import json
import os
import shutil
import sys
from pathlib import Path
from typing import Any

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.engine import URL, make_url
from sqlalchemy.exc import ArgumentError, SQLAlchemyError
from sqlalchemy.pool import NullPool

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from scripts.legacy_schema_fixture import (
    EXPECTED_LEGACY_REVISION,
    PREPARED_FIXTURE_FORMAT_VERSION,
    SOURCE_EVIDENCE_FILENAME,
    FixtureError,
    _read_fixture,
    _read_original_source_evidence,
    _run_client_tool,
    _schema_manifest_functions,
    _schema_only_sql_is_safe,
    _sha256_file,
    _source_observed_metadata,
    _structural_manifest,
    _verify_disposable_target,
    _database_client_environment,
    _is_valid_port_number,
)


PREPARE_DATABASE = "qubira_test_fixture_prepare"
PREPARE_ROLE = "qubira_test"
PREPARE_SERVER_VERSION = "16.16"


def _is_inside_repository(path: Path) -> bool:
    return any((parent / ".git").exists() for parent in (path, *path.parents))


def _remove_generated_package(output_dir: Path) -> None:
    for name in ("schema.sql", SOURCE_EVIDENCE_FILENAME, "provenance.json"):
        path = output_dir / name
        if path.is_file() or path.is_symlink():
            path.unlink()
    if output_dir.is_dir():
        output_dir.rmdir()


def _reconstruct_metadata(
    schema_path: Path,
    evidence: dict[str, Any],
    *,
    source_evidence_sha256: str,
    schema_sha256: str,
    source_server_version: str,
    target_url: URL,
    expected_host: str,
    expected_port: int,
    expected_database: str,
    expected_user: str,
) -> dict[str, Any]:
    if source_server_version != PREPARE_SERVER_VERSION:
        raise FixtureError("Fixture preparation requires the evidenced PostgreSQL 16.16 source.")
    if not _schema_only_sql_is_safe(schema_path.read_text(encoding="utf-8")):
        raise FixtureError("Schema fixture contains records or credential-like defaults.")

    _verify_disposable_target(
        target_url,
        expected_host=expected_host,
        expected_port=expected_port,
        expected_database=expected_database,
        expected_user=expected_user,
        source_server_version=source_server_version,
    )

    psql = shutil.which("psql")
    if not psql:
        raise FixtureError("psql must be installed and available on PATH.")
    _run_client_tool(
        psql,
        [
            "-X",
            "-v",
            "ON_ERROR_STOP=1",
            "--single-transaction",
            "--file",
            str(schema_path),
        ],
        environment=_database_client_environment(target_url, read_only=False),
    )

    build_schema_manifest, manifest_fingerprint = _schema_manifest_functions()
    engine = create_engine(target_url, poolclass=NullPool)
    try:
        with engine.connect() as connection:
            database, role, server_version, schema = connection.execute(
                text(
                    "SELECT current_database(), current_user, "
                    "current_setting('server_version'), current_schema()"
                )
            ).one()
            if (
                database != expected_database
                or role != expected_user
                or server_version.split()[0] != PREPARE_SERVER_VERSION
                or schema != "public"
            ):
                raise FixtureError("Disposable preparation database identity or version is invalid.")

            table_names = inspect(connection).get_table_names(schema="public")
            for table_name in table_names:
                quoted_table = connection.dialect.identifier_preparer.quote(table_name)
                row_count = connection.exec_driver_sql(
                    f'SELECT count(*) FROM "public".{quoted_table}'
                ).scalar_one()
                if row_count:
                    raise FixtureError("Schema restore unexpectedly contains application records.")
            if "alembic_version" not in table_names:
                raise FixtureError("Restored schema has no Alembic revision table.")
            if connection.execute(
                text("SELECT version_num FROM public.alembic_version")
            ).scalars().all():
                raise FixtureError("Preparation database already contains revision metadata.")

            manifest = _structural_manifest(
                build_schema_manifest(connection, schema="public")
            )
            manifest_sha256 = manifest_fingerprint(manifest)

        with engine.begin() as connection:
            connection.execute(
                text(
                    "INSERT INTO public.alembic_version (version_num) "
                    "VALUES (:revision)"
                ),
                {"revision": EXPECTED_LEGACY_REVISION},
            )
            revisions = connection.execute(
                text("SELECT version_num FROM public.alembic_version")
            ).scalars().all()
            if revisions != [EXPECTED_LEGACY_REVISION]:
                raise FixtureError("Locally reconstructed legacy revision failed verification.")
    except SQLAlchemyError as error:
        raise FixtureError(
            "Disposable schema reconstruction failed; database diagnostics were suppressed."
        ) from error
    finally:
        engine.dispose()

    source_observed = _source_observed_metadata(
        evidence,
        source_evidence_sha256=source_evidence_sha256,
        schema_sha256=schema_sha256,
        source_server_version=source_server_version,
    )
    return {
        "format_version": PREPARED_FIXTURE_FORMAT_VERSION,
        "source_observed": source_observed,
        "local_reconstruction": {
            "postgres_server_version": PREPARE_SERVER_VERSION,
            "schema_name": "public",
            "legacy_revision": EXPECTED_LEGACY_REVISION,
            "contains_application_records": False,
            "contains_credentials": False,
            "schema_manifest": manifest,
            "schema_manifest_sha256": manifest_sha256,
            "database_identity": {
                "host": expected_host,
                "port": expected_port,
                "database": expected_database,
                "user": expected_user,
                "postgres_server_version": PREPARE_SERVER_VERSION,
            },
        },
    }


def prepare_fixture(arguments: argparse.Namespace) -> None:
    schema_path = Path(arguments.schema_file).expanduser().resolve()
    evidence_path = Path(arguments.evidence_file).expanduser().resolve()
    output_dir = Path(arguments.output_dir).expanduser().resolve()
    if _is_inside_repository(output_dir):
        raise FixtureError("Prepared fixture output must be outside every repository worktree.")
    if output_dir.exists():
        raise FixtureError("Prepared fixture output directory must not already exist.")
    if not output_dir.parent.is_dir():
        raise FixtureError("Prepared fixture output parent directory must already exist.")
    if output_dir in (schema_path, evidence_path) or output_dir in schema_path.parents or output_dir in evidence_path.parents:
        raise FixtureError("Prepared fixture output must not overlap either source file.")

    evidence, source_server_version = _read_original_source_evidence(
        evidence_path,
        schema_path,
        expected_source_evidence_sha256=arguments.expected_source_evidence_sha256,
        expected_schema_sha256=arguments.expected_schema_sha256,
    )
    raw_url = os.environ.get("QUBIRA_TEST_POSTGRESQL_URL", "").strip()
    if not raw_url:
        raise FixtureError("QUBIRA_TEST_POSTGRESQL_URL must identify a disposable loopback database.")
    try:
        target_url = make_url(raw_url)
    except ArgumentError as error:
        raise FixtureError("QUBIRA_TEST_POSTGRESQL_URL is not a valid database URL.") from error
    if (
        target_url.host != arguments.expected_target_host
        or int(target_url.port or 5432) != arguments.expected_target_port
        or target_url.database != arguments.expected_target_database
        or target_url.username != arguments.expected_target_user
        or arguments.expected_target_host != "127.0.0.1"
        or not _is_valid_port_number(arguments.expected_target_port)
        or arguments.expected_target_database != PREPARE_DATABASE
        or arguments.expected_target_user != PREPARE_ROLE
        or os.environ.get("QUBIRA_TEST_MODE") != "1"
        or os.environ.get("ENVIRONMENT", "").casefold() != "test"
    ):
        raise FixtureError("Preparation target is not the explicitly approved disposable database.")

    reconstructed = _reconstruct_metadata(
        schema_path,
        evidence,
        source_evidence_sha256=arguments.expected_source_evidence_sha256.lower(),
        schema_sha256=arguments.expected_schema_sha256.lower(),
        source_server_version=source_server_version,
        target_url=target_url,
        expected_host=arguments.expected_target_host,
        expected_port=arguments.expected_target_port,
        expected_database=arguments.expected_target_database,
        expected_user=arguments.expected_target_user,
    )

    provenance_bytes = (
        json.dumps(reconstructed, indent=2, sort_keys=True) + "\n"
    ).encode("utf-8")
    output_dir.mkdir(mode=0o700)
    try:
        (output_dir / "schema.sql").write_bytes(schema_path.read_bytes())
        (output_dir / SOURCE_EVIDENCE_FILENAME).write_bytes(evidence_path.read_bytes())
        (output_dir / "provenance.json").write_bytes(provenance_bytes)
        provenance_sha256 = _sha256_file(output_dir / "provenance.json")
        _read_fixture(
            output_dir,
            expected_provenance_sha256=provenance_sha256,
            expected_schema_sha256=arguments.expected_schema_sha256,
            expected_source_evidence_sha256=arguments.expected_source_evidence_sha256,
        )
    except (OSError, FixtureError):
        _remove_generated_package(output_dir)
        raise

    github_output = os.environ.get("GITHUB_OUTPUT")
    if github_output:
        with Path(github_output).open("a", encoding="utf-8") as output:
            output.write(f"provenance_sha256={provenance_sha256}\n")
    print("Prepared fixture package verified; source files preserved byte-for-byte.")
    print(f"Source evidence SHA-256: {arguments.expected_source_evidence_sha256.lower()}")
    print(f"Schema SHA-256: {arguments.expected_schema_sha256.lower()}")
    print(f"Prepared provenance SHA-256: {provenance_sha256}")
    print(f"Reconstructed PostgreSQL version: {PREPARE_SERVER_VERSION}")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description=(
            "Verify original schema evidence and prepare a private validation "
            "package from a disposable PostgreSQL 16.16 restore."
        )
    )
    parser.add_argument("--schema-file", required=True)
    parser.add_argument("--evidence-file", required=True)
    parser.add_argument("--output-dir", required=True)
    parser.add_argument("--expected-source-evidence-sha256", required=True)
    parser.add_argument("--expected-schema-sha256", required=True)
    parser.add_argument("--expected-target-host", required=True)
    parser.add_argument("--expected-target-port", type=int, required=True)
    parser.add_argument("--expected-target-database", required=True)
    parser.add_argument("--expected-target-user", required=True)
    arguments = parser.parse_args(argv)
    try:
        prepare_fixture(arguments)
    except FixtureError as error:
        print(f"Fixture preparation blocked: {error}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
