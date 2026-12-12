import json
from pathlib import Path

import pytest

from cataloglift.cli import main


def test_local_labels(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    labels = tmp_path / "labels.csv"
    args = ["eval-local", "fixtures/demo-catalog.csv", str(labels)]
    labels.write_text("query,id\nfolding planter,sku-0000\n", encoding="utf-8")
    assert main(args) == 0
    report = capsys.readouterr().out
    rows = json.loads(report)["rows"]
    assert len(rows) == 3
    assert rows[0]["recall"] == 1
    assert main(args) == 0
    assert capsys.readouterr().out == report
    for body in ("", "mug,missing", ",sku-0000", "a,sku-0000\na,sku-0000"):
        labels.write_text("query,id\n" + body, encoding="utf-8")
        assert main(args) == 1
