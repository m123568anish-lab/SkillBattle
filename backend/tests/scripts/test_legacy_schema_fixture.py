import pytest

from scripts.legacy_schema_fixture import (
    FixtureError,
    _identity_digest,
    _postgres_url,
    _schema_only_sql_is_safe,
    _short_server_version,
    _supported_server_version,
    _structural_manifest,
    _validate_explicit_identity,
)


def test_schema_fixture_requires_an_explicit_matching_database_identity():
    url = _postgres_url(
        "postgresql+psycopg://fixture-reader:private@db.example.test:5432/neondb",
        environment_variable="QUBIRA_LEGACY_SOURCE_DATABASE_URL",
    )

    _validate_explicit_identity(
        url,
        expected_host="db.example.test",
        expected_port=5432,
        expected_database="neondb",
        expected_user="fixture-reader",
    )
    with pytest.raises(FixtureError, match="explicitly approved identity"):
        _validate_explicit_identity(
            url,
            expected_host="other.example.test",
            expected_port=5432,
            expected_database="neondb",
            expected_user="fixture-reader",
        )


def test_restore_target_url_must_be_postgresql():
    with pytest.raises(FixtureError, match="require PostgreSQL"):
        _postgres_url(
            "sqlite:///not-a-source-database.db",
            environment_variable="QUBIRA_LEGACY_SOURCE_DATABASE_URL",
        )


@pytest.mark.parametrize(
    "sql",
    [
        "COPY public.users (id) FROM stdin;",
        "ALTER TABLE public.users ALTER COLUMN api_key SET DEFAULT 'secret-value-123';",
    ],
)
def test_schema_fixture_rejects_application_records_and_credential_defaults(sql):
    assert _schema_only_sql_is_safe(sql) is False


def test_schema_fixture_accepts_schema_ddl_and_redacts_privilege_fingerprint():
    assert _schema_only_sql_is_safe(
        "CREATE TABLE public.synthetic_accounts (id integer PRIMARY KEY);"
    )
    manifest = {
        "engine": {"dialect": "postgresql", "server_version": [16, 11]},
        "tables": [{"name": "synthetic_accounts"}],
        "schema_ownership": [{"schema": "public", "owner": "production_admin"}],
        "privileges": [{"name": "secret-role"}],
    }

    structural = _structural_manifest(manifest)

    assert structural == {
        "engine": {"dialect": "postgresql"},
        "tables": [{"name": "synthetic_accounts"}],
    }


def test_schema_fixture_server_version_and_identity_fingerprint_are_reproducible():
    assert _short_server_version("16.11 (Ubuntu 16.11-1)") == "16.11"
    assert _short_server_version("18.6") == "18.6"
    assert _supported_server_version("16.11")
    assert _supported_server_version("18.6")
    assert not _supported_server_version("18.5")
    with pytest.raises(FixtureError, match="not recognizable"):
        _short_server_version("unknown")

    assert _identity_digest("LOCALHOST", 5432, "qubira_test_a", "tester") == (
        _identity_digest("localhost", 5432, "qubira_test_a", "tester")
    )
