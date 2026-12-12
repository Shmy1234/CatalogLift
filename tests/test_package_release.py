import importlib.util
import zipfile
from pathlib import Path

import pytest

SCRIPT = Path(__file__).resolve().parent.parent / "scripts" / "package_release.py"
spec = importlib.util.spec_from_file_location("package_release", SCRIPT)
assert spec is not None
assert spec.loader is not None
package_release = importlib.util.module_from_spec(spec)
spec.loader.exec_module(package_release)


def make_root(tmp_path: Path, with_dist: bool) -> Path:
    for name in ("LICENSE", "docs/release.md", *package_release.FIXTURES):
        (tmp_path / name).parent.mkdir(parents=True, exist_ok=True)
        (tmp_path / name).write_text(name, encoding="utf-8")
    if with_dist:
        (tmp_path / "web/dist/assets").mkdir(parents=True)
        (tmp_path / "web/dist/index.html").write_text("<html>", encoding="utf-8")
        (tmp_path / "web/dist/assets/app.js").write_text("x", encoding="utf-8")
    return tmp_path


def test_zip_holds_wheel_app_license_readme_and_fixtures(tmp_path: Path) -> None:
    root = make_root(tmp_path / "root", with_dist=True)
    wheel = tmp_path / "cataloglift-0.1.0-py3-none-any.whl"
    wheel.write_bytes(b"wheel")
    target = tmp_path / "out" / "r.zip"
    package_release.write_zip(package_release.release_entries(root, wheel), target, "p")
    names = set(zipfile.ZipFile(target).namelist())
    assert names == {
        "p/cataloglift-0.1.0-py3-none-any.whl",
        "p/LICENSE",
        "p/README.md",
        "p/fixtures/demo-catalog.csv",
        "p/fixtures/demo-replay.json",
        "p/web/dist/index.html",
        "p/web/dist/assets/app.js",
    }


def test_zip_is_byte_reproducible(tmp_path: Path) -> None:
    root = make_root(tmp_path / "root", with_dist=True)
    wheel = tmp_path / "w.whl"
    wheel.write_bytes(b"wheel")
    entries = package_release.release_entries(root, wheel)
    package_release.write_zip(entries, tmp_path / "a.zip", "p")
    package_release.write_zip(entries, tmp_path / "b.zip", "p")
    assert (tmp_path / "a.zip").read_bytes() == (tmp_path / "b.zip").read_bytes()


def test_missing_web_build_stops_packaging(tmp_path: Path) -> None:
    root = make_root(tmp_path, with_dist=False)
    with pytest.raises(SystemExit, match="web/dist"):
        package_release.release_entries(root, tmp_path / "w.whl")
