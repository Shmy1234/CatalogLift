import json
import sys
from collections.abc import Iterator
from pathlib import Path

import pytest
from hypothesis import given
from hypothesis import strategies as st

from cataloglift.cli import main
from cataloglift.domain import Filters, Item
from cataloglift.postings import SearchIndex, stream_search
from cataloglift.retrieval import HashingEmbedder, HybridIndex, Mode
from cataloglift.union import counts


@given(
    st.lists(st.sampled_from(["red cup", "blue", "cup", "RED", "!!!"]), max_size=60),
    st.sampled_from(["cup cup", "red blue", "cupp", "absent"]),
)
def test_exhaustive(titles: list[str], query: str) -> None:
    items = [Item(str(i), title, "", 0, 1, "") for i, title in enumerate(titles)]
    oracle = HybridIndex(items, HashingEmbedder())
    for mode in (Mode.LEXICAL, Mode.HYBRID):
        expected = oracle.search(query, Filters(), 10, mode)
        assert SearchIndex(items, mode).search(query) == [hit.item.id for hit in expected]


def test_changes_and_recovery(tmp_path: Path) -> None:
    path = tmp_path / "items.csv"

    def queries() -> Iterator[str]:
        path.write_text("id,title,price\na,cup,1\n")
        yield "cup"
        yield ""
        path.write_text("id,title,price\na,hat,1\n")
        yield "cup"
        yield "hat"
        path.write_text("id,title,price\na,hat,1\na,cup,1\n")
        yield "hat"
        path.write_text("id,title,price\nb,hat,1\n")
        yield "hat"

    rows = [json.loads(row) for row in stream_search(path, queries(), Mode.LEXICAL)]
    assert rows[0] == ["a"]
    assert "error" in rows[1]
    assert rows[2:4] == [[], ["a"]]
    assert "error" in rows[4]
    assert rows[5] == ["b"]


def test_judged_only() -> None:
    assert counts(["x", "a", "b"], {"a": "E", "b": "I", "c": "E"}) == (2, 1, 1, 1, 7)
    with pytest.raises(ValueError, match="ranking"):
        counts(["a", "a"], {"a": "E"})


def test_cli_reuses_index(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    path = tmp_path / "catalog.csv"
    path.write_text("id,title,price\na,cup,1\nb,cup,2\n")
    seen = []

    def lines() -> Iterator[str]:
        yield "cup\n"
        yield "cup\n"
        path.write_text("id,title,price\na,hat,1\nb,hat,2\n")
        yield "hat\n"
        path.write_text("missing\n")
        yield "hat\n"
        path.write_text("id,title,price\nc,hat,1\n")
        yield "hat\n"

    original = SearchIndex.search

    def track(index: SearchIndex, query: str) -> list[str]:
        seen.append(index)
        return original(index, query)

    monkeypatch.setattr(SearchIndex, "search", track)
    monkeypatch.setattr(sys, "stdin", lines())
    assert main(["search-stream", str(path)]) == 0
    rows = [json.loads(row) for row in capsys.readouterr().out.splitlines()]
    assert rows[:3] == [["a", "b"]] * 3
    assert "error" in rows[3]
    assert rows[4] == ["c"]
    assert seen[0] is seen[1]
    assert len(set(seen)) == 3
