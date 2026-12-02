"""Fetch the five pinned 2022 freight inputs into a separate local directory.

WHAT IT ADDS. Verifies each publisher file before it can enter the rebuild.

WHAT ONE ROW IS. One raw file with its URL, version path and SHA-256.

TRAPS. The rebuild reads the shared store. Fetch only into a separate directory.
"""
import argparse
from hashlib import file_digest
from pathlib import Path
import subprocess
from tempfile import NamedTemporaryFile

CFS = "https://www2.census.gov/programs-surveys/cfs"
FAF = "https://faf.ornl.gov/faf6/data"
INPUTS = {
    "CF2200A17.zip": (
        "census-cfs/2026-12-02-er",
        f"{CFS}/data/2022/CF2200A17.zip",
        "05745fa0649ce9fdfb1f8a187f17bdd5e7dc5fe94fb9db89f6f941fc5d34deaf",
    ),
    "list2022.xlsx": (
        "census-cfs/2026-12-02-er",
        f"{CFS}/technical-documentation/geographies/list2022.xlsx",
        "59924e99394cc3ef6a32880e0c0d6654385ae60acd8957b3ac70a6e540258c7f",
    ),
    "FAF6.0.zip": (
        "faf/2026-12-02-er",
        f"{FAF}/Download_Files/ZIP/FAF6.0.zip",
        "5322ca3ac1b1fd07d522bc00382a90c47261f80a3af52a4f6bcfbc7a6a503e29",
    ),
    "zones.xlsx": (
        "faf/2026-12-02-er",
        f"{FAF}/FAF6%20Zone%20ID%20with%202022%20CFS%20Area%20Code.xlsx",
        "3a08b907a19ce6589c296376533caa1fe6485fc7417a563a86f11a362baa53b9",
    ),
    "cbp22co.zip": (
        "cbp/2026-11-23-county-zip",
        "https://www2.census.gov/programs-surveys/cbp/datasets/2022/cbp22co.zip",
        "dcea1d9a7060cdb763c841d863163856ba8d5a50dce9056992bdeacd08ff99b4",
    ),
}


def verify(file, name):
    _, _, expected = INPUTS[name]
    digest = file_digest(file, "sha256").hexdigest()
    if digest != expected:
        raise ValueError(f"{name} SHA-256 mismatch: expected {expected}, got {digest}")
    file.seek(0)


def fetch(raw_dir, name):
    directory, url, _ = INPUTS[name]
    path = raw_dir / directory / name
    if "atlas-store" in path.resolve().parts or "atlas-store" in path.parent.resolve().parts:
        raise ValueError("Use an output directory outside atlas-store")
    if path.exists():
        with path.open("rb") as file:
            verify(file, name)
        return path

    path.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=path.parent, delete=False) as file:
        temp = Path(file.name)
        try:
            subprocess.run(["curl", "-fLsS", "-A", "Mozilla/5.0", "--max-time", "600",
                            "-o", str(temp), url], check=True)
            verify(file, name)
            file.close()
            temp.replace(path)
        finally:
            temp.unlink(missing_ok=True)
    return path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--raw-dir", required=True, type=Path, help="Write to a separate local raw directory")
    args = parser.parse_args()
    for name in INPUTS:
        try:
            print(f"Verified {fetch(args.raw_dir, name)}")
        except (OSError, ValueError, subprocess.CalledProcessError) as error:
            raise SystemExit(str(error)) from error


if __name__ == "__main__":
    main()
