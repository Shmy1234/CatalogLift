from pathlib import Path

import pytest

from cataloglift.cli import main


def test_end_to_end_workflow(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    catalog = tmp_path / "catalog.csv"
    replay = tmp_path / "replay.json"
    assert main(["generate", str(catalog), "--count", "80"]) == 0
    assert main(["index", str(catalog)]) == 0
    assert "indexed 80 items" in capsys.readouterr().out
    assert main(["search", str(catalog), "ceramic mug", "--max-price", "60"]) == 0
    assert "ceramic" in capsys.readouterr().out.lower()
    assert main(["report", str(catalog)]) == 0
    assert "simulated" in capsys.readouterr().out
    assert main(["record", str(catalog), str(replay), "ceramic mug"]) == 0
    capsys.readouterr()
    assert main(["ask", str(catalog), str(replay), "ceramic mug"]) == 0
    out = capsys.readouterr().out
    assert "cited: sku-" in out


def test_ask_without_recording_fails_cleanly(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    catalog = tmp_path / "catalog.csv"
    replay = tmp_path / "replay.json"
    replay.write_text("{}", encoding="utf-8")
    main(["generate", str(catalog), "--count", "40"])
    capsys.readouterr()
    assert main(["ask", str(catalog), str(replay), "ceramic mug"]) == 1
    assert "no recording" in capsys.readouterr().err


def test_bad_catalog_reports_error(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    catalog = tmp_path / "bad.csv"
    catalog.write_text("id,title\na,b\n", encoding="utf-8")
    assert main(["index", str(catalog)]) == 1
    assert "missing required columns" in capsys.readouterr().err


def test_demo_fixtures_replay(capsys: pytest.CaptureFixture[str]) -> None:
    root = Path(__file__).resolve().parent.parent / "fixtures"
    args = [str(root / "demo-catalog.csv"), str(root / "demo-replay.json"), "ceramic mug"]
    assert main(["ask", *args]) == 0
    assert "cited: sku-" in capsys.readouterr().out


def test_eval_prints_and_writes_measured_table(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    target = tmp_path / "eval" / "results.json"
    assert main(["eval", "--json", str(target)]) == 0
    out = capsys.readouterr().out
    assert "measured" in out
    assert "hybrid" in out
    assert target.exists()


def test_missing_catalog_file_fails_cleanly(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    missing = tmp_path / "missing.csv"
    assert main(["serve", str(missing)]) == 1
    assert main(["index", str(missing)]) == 1
    error = capsys.readouterr().err
    assert "error: cannot read" in error
    assert "Traceback" not in error
