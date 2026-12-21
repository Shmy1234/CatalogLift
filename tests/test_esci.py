import math

import pytest

from cataloglift.esci import assemble, choose, ndcg, order, paired


def test_selection_is_split_safe_and_independent_of_input_order() -> None:
    rows = [(1, "train", "train"), (2, "Train ", "test"), (3, "x", "test"), (4, "y", "test")]
    assert set(choose(rows, 2)) == {3, 4}
    assert choose(rows, 1) == choose(rows[::-1], 1)
    with pytest.raises(ValueError, match="conflicting"):
        choose(rows + [(3, "other", "train")], 2)
    with pytest.raises(ValueError, match="Insufficient"):
        choose(rows, 3)


def test_join_preserves_candidates_without_leaking_labels() -> None:
    pool, labels = assemble("shoe", [("b", "S", "Blue"), ("a", "E", "Red")])
    assert pool == ("shoe", {"a": "Red", "b": "Blue"})
    assert labels == {"a": "E", "b": "S"}


@pytest.mark.parametrize(
    "bad",
    [
        ("a", "I", "Duplicate"),
        ("b", "?", "Bad"),
        ("b", "E", None),
        ("b", "S", "  "),
        ("", "I", "Missing"),
    ],
)
def test_invalid_join_fails_closed(bad: tuple[str, str, str | None]) -> None:
    with pytest.raises(ValueError, match="Invalid|Missing"):
        assemble("shoe", [("a", "E", "Red"), bad])


def test_linear_gains_cutoff_ties_and_zero_ideal() -> None:
    labels = {"a": "C", "b": "S", "c": "E", "d": "I"}
    assert order({"c": 0.0, "b": 1.0, "a": 1.0}) == ["a", "b", "c"]
    expected = (0.01 + 0.1 / math.log2(3) + 0.5) / (1 + 0.1 / math.log2(3) + 0.005)
    assert ndcg(list(labels), labels) == pytest.approx(expected)
    assert ndcg(["a"], {"a": "I"}) == 0
    ids = [str(i) for i in range(11)]
    assert ndcg(ids, dict.fromkeys(ids, "I") | {"10": "E"}) == 0
    with pytest.raises(ValueError, match="permutation"):
        ndcg(["a"] * 4, labels)


def test_paired_counts_and_constant_difference() -> None:
    assert paired([0.25] * 3) == (0.25, 0.25, 0.25, 3, 0, 0)
    assert paired([1.0, -1.0, 0.0])[3:] == (1, 1, 1)


def test_frozen_sample_order() -> None:
    assert choose([(k, str(k), "test") for k in range(10)], 3) == [5, 7, 0]
    with pytest.raises(ValueError, match="Nonfinite"):
        order({"a": math.nan})
