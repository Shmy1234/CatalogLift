import pytest

from cataloglift.domain import Filters
from cataloglift.retrieval import RRF_K, HashingEmbedder, HybridIndex, Mode, reciprocal_rank_fusion
from tests.support import sample_items


def test_fusion_adds_reciprocals_for_overlapping_items() -> None:
    fused = reciprocal_rank_fusion([["lexical", "both"], ["semantic", "both"]])
    assert [item for item, _ in fused] == ["both", "lexical", "semantic"]
    assert dict(fused) == pytest.approx(
        {"both": 2 / (RRF_K + 2), "lexical": 1 / (RRF_K + 1), "semantic": 1 / (RRF_K + 1)}
    )


def test_fusion_with_missing_branch_preserves_remaining_ranking() -> None:
    assert reciprocal_rank_fusion([[], []]) == []
    assert reciprocal_rank_fusion([[], ["z", "a"]]) == [
        ("z", 1 / (RRF_K + 1)),
        ("a", 1 / (RRF_K + 2)),
    ]


def test_hybrid_fuses_full_filtered_rankings_before_applying_limit() -> None:
    items = sample_items()
    index = HybridIndex(items, HashingEmbedder())
    query, filters = "mug cups", Filters(max_price=15.0)
    lexical = index.search(query, filters, len(items), Mode.LEXICAL)
    semantic = index.search(query, filters, len(items), Mode.SEMANTIC)
    rankings = [[hit.item.id for hit in hits] for hits in (lexical, semantic)]
    expected = reciprocal_rank_fusion(rankings)[:1]
    hits = index.search(query, filters, 1, Mode.HYBRID)
    assert expected
    assert [(hit.item.id, hit.score) for hit in hits] == expected
