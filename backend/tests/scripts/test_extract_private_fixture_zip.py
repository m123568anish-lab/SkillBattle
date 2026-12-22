from __future__ import annotations

import base64
import io
import zipfile
from pathlib import Path

import pytest
import scripts.extract_private_fixture_zip as fixture_zip

from scripts.extract_private_fixture_zip import (
    FixtureZipError,
    extract_fixture_zip,
)


def _zip_bytes(entries: dict[str, bytes]) -> str:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
        for name, content in entries.items():
            archive.writestr(name, content)
    return base64.b64encode(buffer.getvalue()).decode("ascii")


def test_fixture_zip_rejects_missing_secret(tmp_path: Path) -> None:
    with pytest.raises(FixtureZipError, match="missing"):
        extract_fixture_zip("", tmp_path / "fixture")


def test_fixture_zip_rejects_invalid_base64(tmp_path: Path) -> None:
    with pytest.raises(FixtureZipError, match="base64"):
        extract_fixture_zip("%%%not-base64%%%", tmp_path / "fixture")


def test_fixture_zip_rejects_invalid_zip(tmp_path: Path) -> None:
    with pytest.raises(FixtureZipError, match="invalid"):
        extract_fixture_zip(base64.b64encode(b"not a zip").decode("ascii"), tmp_path / "fixture")


def test_fixture_zip_rejects_unexpected_entries(tmp_path: Path) -> None:
    encoded = _zip_bytes({"schema.sql": b"schema", "extra.txt": b"extra"})
    with pytest.raises(FixtureZipError, match="exactly"):
        extract_fixture_zip(encoded, tmp_path / "fixture")


def test_fixture_zip_rejects_incorrect_schema_checksum(tmp_path: Path) -> None:
    encoded = _zip_bytes({"schema.sql": b"wrong schema", "provenance.json": b"evidence"})
    with pytest.raises(FixtureZipError, match="schema digest"):
        extract_fixture_zip(encoded, tmp_path / "fixture")


def test_fixture_zip_accepts_valid_zip_with_two_pinned_entries(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    import hashlib

    schema = b"verified schema"
    provenance = b"verified evidence"
    monkeypatch.setattr(
        fixture_zip,
        "EXPECTED_SCHEMA_SHA256",
        hashlib.sha256(schema).hexdigest(),
    )
    monkeypatch.setattr(
        fixture_zip,
        "EXPECTED_PROVENANCE_SHA256",
        hashlib.sha256(provenance).hexdigest(),
    )
    encoded = _zip_bytes(
        {
            "schema.sql": schema,
            "provenance.json": provenance,
        }
    )

    output_dir = tmp_path / "fixture"
    extract_fixture_zip(encoded, output_dir)

    assert (output_dir / "schema.sql").read_bytes() == schema
    assert (output_dir / "provenance.json").read_bytes() == provenance
