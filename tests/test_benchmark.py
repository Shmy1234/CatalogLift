import itertools
import json
import random
from pathlib import Path

import pytest

from cataloglift.benchmark import percentile, run_benchmark
from cataloglift.cli import main
from cataloglift.generate import generate_catalog


def fake_clock(step: float) -> "itertools.count[float]":
    return itertools.count(0.0, step)


def test_percentile_interpolates_and_rejects_empty() -> None:
    assert percentile([1.0, 2.0, 3.0, 4.0], 50) == 2.5
    assert percentile([5.0], 95) == 5.0
    with pytest.raises(ValueError, match="no samples"):
        percentile([], 50)


def test_benchmark_times_index_and_every_mode_with_injected_clock() -> None:
    items = generate_catalog(30, random.Random(1))
    ticks = fake_clock(0.001)
    result = run_benchmark(items, ["mug", "lamp"], repeats=3, clock=lambda: next(ticks))
    assert result.label == "measured"
    assert result.index_ms == pytest.approx(1.0)
    assert [row.mode for row in result.rows] == ["lexical", "semantic", "hybrid"]
    for row in result.rows:
        assert row.samples == 6
        assert row.p50_ms == pytest.approx(1.0)
        assert row.p95_ms >= row.p50_ms
        assert row.stdev_ms == pytest.approx(0.0, abs=1e-9)


def test_benchmark_rejects_bad_repeats() -> None:
    with pytest.raises(ValueError, match="at least one"):
        run_benchmark(generate_catalog(5, random.Random(1)), ["mug"], repeats=0)


def test_bench_cli_writes_labelled_json(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    out = tmp_path / "bench.json"
    assert main(["bench", "--count", "40", "--repeats", "2", "--json", str(out)]) == 0
    payload = json.loads(out.read_text(encoding="utf-8"))
    assert payload["label"] == "measured"
    assert payload["items"] == 40
    assert {row["mode"] for row in payload["rows"]} == {"lexical", "semantic", "hybrid"}
    assert "p95" in capsys.readouterr().out
