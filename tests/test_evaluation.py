import random

from cataloglift.domain import Filters
from cataloglift.evaluation import build_probes, evaluate, ndcg_at_k, recall_at_k
from cataloglift.generate import generate_catalog
from cataloglift.retrieval import HashingEmbedder, HybridIndex, Mode
from tests.support import make_item


def test_ndcg_is_one_for_ideal_ranking() -> None:
    assert ndcg_at_k(["a", "b", "c"], {"a": 2, "b": 1}, 10) == 1.0


def test_ndcg_is_zero_without_relevant_hits() -> None:
    assert ndcg_at_k(["x", "y"], {"a": 2}, 10) == 0.0


def test_ndcg_penalises_late_relevant_items() -> None:
    assert 0.0 < ndcg_at_k(["x", "a"], {"a": 1}, 10) < 1.0


def test_recall_caps_denominator_at_k() -> None:
    relevant = {str(n): 1 for n in range(20)}
    assert recall_at_k([str(n) for n in range(10)], relevant, 10) == 1.0
    assert recall_at_k(["0", "x"], {"0": 1, "1": 1}, 10) == 0.5


def test_probes_are_deterministic_and_judged() -> None:
    items = generate_catalog(120, random.Random(7))
    first = build_probes(items, random.Random(3))
    second = build_probes(items, random.Random(3))
    assert first == second
    assert {probe.kind for probe in first} == {"exact", "noun", "typo", "typo-noun"}
    assert all(probe.relevant for probe in first)


def test_evaluate_reports_every_mode_and_kind() -> None:
    items = generate_catalog(120, random.Random(7))
    index = HybridIndex(items, HashingEmbedder())
    result = evaluate(items, index, random.Random(3))
    modes = {row.mode for row in result.rows}
    assert modes == {mode.value for mode in Mode}
    assert all(0.0 <= row.ndcg <= 1.0 and 0.0 <= row.recall <= 1.0 for row in result.rows)
    assert result.label == "measured"


def test_category_filter_excludes_other_categories() -> None:
    item = make_item("1", "Mug")
    assert Filters(category="general").allows(item)
    assert not Filters(category="garden").allows(item)


def test_seeded_evaluation_is_invariant_to_catalog_order() -> None:
    items = generate_catalog(40, random.Random(7))
    reordered = list(reversed(items))
    original = evaluate(items, HybridIndex(items, HashingEmbedder()), random.Random(13))
    repeated = evaluate(reordered, HybridIndex(reordered, HashingEmbedder()), random.Random(13))
    assert repeated == original


def test_empty_catalog_measures_zero_queries_and_scores() -> None:
    result = evaluate([], HybridIndex([], HashingEmbedder()), random.Random(13))
    assert result.items == 0
    assert {(row.mode, row.kind) for row in result.rows} == {
        (mode.value, kind) for mode in Mode for kind in ("exact", "noun", "typo", "typo-noun")
    }
    assert all((row.queries, row.ndcg, row.recall) == (0, 0.0, 0.0) for row in result.rows)
