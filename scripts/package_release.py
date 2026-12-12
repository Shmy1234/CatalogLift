import contextlib
import sys
import tempfile
import zipfile
from pathlib import Path

from setuptools import build_meta

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / "artifacts" / "release"
FIXED_TIME = (2026, 1, 1, 0, 0, 0)
FIXTURES = ("fixtures/demo-catalog.csv", "fixtures/demo-replay.json")


def build_wheel(destination: Path) -> Path:
    with contextlib.chdir(ROOT):
        name = build_meta.build_wheel(str(destination))
    return destination / str(name)


def release_entries(root: Path, wheel: Path) -> list[tuple[Path, str]]:
    dist = root / "web" / "dist"
    if not (dist / "index.html").is_file():
        raise SystemExit("web/dist/index.html missing: run npm --prefix web run build")
    entries = [(wheel, wheel.name), (root / "LICENSE", "LICENSE")]
    entries.append((root / "docs" / "release.md", "README.md"))
    entries += [(root / name, name) for name in FIXTURES]
    files = sorted(p for p in dist.rglob("*") if p.is_file())
    entries += [(p, "web/dist/" + p.relative_to(dist).as_posix()) for p in files]
    return entries


def write_zip(entries: list[tuple[Path, str]], target: Path, prefix: str) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as archive:
        for source, name in entries:
            info = zipfile.ZipInfo(f"{prefix}/{name}", FIXED_TIME)
            info.compress_type = zipfile.ZIP_DEFLATED
            archive.writestr(info, source.read_bytes())


def main() -> None:
    with tempfile.TemporaryDirectory() as scratch:
        wheel = build_wheel(Path(scratch))
        target = OUTPUT / "cataloglift-0.1.0.zip"
        write_zip(release_entries(ROOT, wheel), target, "cataloglift-0.1.0")
    sys.stdout.write(f"wrote {target}\n")


if __name__ == "__main__":
    main()
