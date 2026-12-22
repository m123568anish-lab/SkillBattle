from __future__ import annotations

import argparse
import base64
import binascii
import hashlib
import os
import sys
import zipfile
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

EXPECTED_SCHEMA_SHA256 = "cc335f8bcb2f9257830e0512459b0017f6a70417df077256847cf9bb2a565adb"
EXPECTED_PROVENANCE_SHA256 = "64caa6922b1557c949e2a27781628a79c82166534ee7483a0bf7d3529e61aad8"


class FixtureZipError(RuntimeError):
    pass


def _sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def extract_fixture_zip(encoded_value: str, output_dir: Path) -> None:
    if not encoded_value:
        raise FixtureZipError("QUBIRA_SYNTHETIC_FIXTURE_ZIP_B64 is missing.")
    if len(encoded_value.encode("ascii")) > 48 * 1024:
        raise FixtureZipError("Base64 fixture value exceeds the GitHub secret size limit.")
    try:
        archive_bytes = base64.b64decode(encoded_value, validate=True)
    except (binascii.Error, UnicodeEncodeError) as error:
        raise FixtureZipError("Fixture ZIP is not valid base64.") from error

    if output_dir.exists():
        raise FixtureZipError("Fixture output directory must not already exist.")

    import io

    try:
        with zipfile.ZipFile(io.BytesIO(archive_bytes), "r") as archive:
            infos = archive.infolist()
            names = [info.filename for info in infos]
            if len(infos) != 2 or set(names) != {"schema.sql", "provenance.json"}:
                raise FixtureZipError("Fixture ZIP must contain exactly schema.sql and provenance.json.")
            if any(info.is_dir() or info.filename.startswith(("/", "\\")) for info in infos):
                raise FixtureZipError("Fixture ZIP contains unsafe paths.")
            if any("\x00" in info.filename or "/" in info.filename or "\\" in info.filename for info in infos):
                raise FixtureZipError("Fixture ZIP contains unexpected nested or unsafe entries.")
            if any(info.flag_bits & 0x1 for info in infos):
                raise FixtureZipError("Fixture ZIP entries must not use encryption.")
            if any(info.external_attr & 0xA0000000 for info in infos):
                raise FixtureZipError("Fixture ZIP entries must not be links or special files.")

            contents = {
                name: archive.read(name)
                for name in names
            }
    except (zipfile.BadZipFile, zipfile.LargeZipFile) as error:
        raise FixtureZipError("Fixture ZIP is invalid.") from error

    schema_sha256 = _sha256(contents["schema.sql"])
    provenance_sha256 = _sha256(contents["provenance.json"])
    if schema_sha256 != EXPECTED_SCHEMA_SHA256:
        raise FixtureZipError("Fixture schema digest is invalid.")
    if provenance_sha256 != EXPECTED_PROVENANCE_SHA256:
        raise FixtureZipError("Fixture provenance digest is invalid.")

    output_dir.mkdir(mode=0o700)
    (output_dir / "schema.sql").write_bytes(contents["schema.sql"])
    (output_dir / "provenance.json").write_bytes(contents["provenance.json"])


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output-dir", required=True)
    parser.add_argument("--base64-env", default="QUBIRA_SYNTHETIC_FIXTURE_ZIP_B64")
    arguments = parser.parse_args()
    try:
        extract_fixture_zip(
            os.environ.get(arguments.base64_env, "").strip(),
            Path(arguments.output_dir).expanduser().resolve(),
        )
    except (FixtureZipError, OSError) as error:
        print(f"Fixture ZIP rejected: {error}", file=sys.stderr)
        return 1
    print("Fixture ZIP verified and extracted privately.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
