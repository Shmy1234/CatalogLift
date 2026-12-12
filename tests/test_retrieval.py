from hypothesis import given
from hypothesis import strategies as st

from cataloglift.domain import Filters
from cataloglift.retrieval import (
    HashingEmbedder,
    HybridIndex,
    Mode,
    reciprocal_rank_fusion,
    tokenize,
)
from tests.support import make_item, sample_items


def test_tokenize_lowercases_and_splits() -> None:
    assert tokenize("Hello, World-42!") == ["hello", "world", "42"]


def test_rrf_prefers_items_ranked_high_in_both_lists() -> None:
    fused = reciprocal_rank_fusion([["a", "b", "c"], ["b", "a", "d"]])
    assert fused[0][0] in {"a", "b"}
    assert {identifier for identifier, _ in fused} == {"a", "b", "c", "d"}


def test_rrf_is_deterministic_on_ties() -> None:
    assert reciprocal_rank_fusion([["x"], ["y"]]) == reciprocal_rank_fusion([["x"], ["y"]])


def test_embedder_is_unit_length_and_stable() -> None:
    embedder = HashingEmbedder()
    first = embedder.embed("ceramic mug")
    assert first == embedder.embed("ceramic mug")
    assert abs(sum(value * value for value in first) - 1.0) < 1e-9


def test_lexical_search_finds_exact_terms() -> None:
    index = HybridIndex(sample_items(), HashingEmbedder())
    hits = index.search("espresso", Filters(), 3, Mode.LEXICAL)
    assert hits[0].item.id == "5"


def test_semantic_search_tolerates_typos() -> None:
    index = HybridIndex(sample_items(), HashingEmbedder())
    hits = index.search("expresso cups", Filters(), 3, Mode.SEMANTIC)
    assert hits[0].item.id == "5"


def test_hybrid_combines_both_signals() -> None:
    index = HybridIndex(sample_items(), HashingEmbedder())
    hits = index.search("expresso cup", Filters(), 3, Mode.HYBRID)
    assert hits[0].item.id == "5"


def test_filters_remove_items_before_ranking() -> None:
    index = HybridIndex(sample_items(), HashingEmbedder())
    cheap = index.search("coffee espresso mug", Filters(max_price=10.0), 5)
    assert all(hit.item.price <= 10.0 for hit in cheap)
    stocked = index.search("wool socks hiking", Filters(in_stock_only=True), 5)
    assert all(hit.item.stock > 0 for hit in stocked)


def test_unrelated_query_returns_nothing() -> None:
    index = HybridIndex(sample_items(), HashingEmbedder())
    assert index.search("zzzzqqqq", Filters(), 5) == []


def test_reindexing_is_deterministic() -> None:
    first = HybridIndex(sample_items(), HashingEmbedder()).search("mug", Filters(), 5)
    second = HybridIndex(sample_items(), HashingEmbedder()).search("mug", Filters(), 5)
    assert first == second


@given(
    st.text(max_size=30),
    st.floats(min_value=0, max_value=40, allow_nan=False),
    st.booleans(),
)
def test_filtered_search_never_violates_filters(
    query: str, max_price: float, stocked: bool
) -> None:
    filters = Filters(max_price=max_price, in_stock_only=stocked)
    index = HybridIndex(sample_items(), HashingEmbedder())
    for mode in Mode:
        for hit in index.search(query, filters, 5, mode):
            assert filters.allows(hit.item)


def test_cold_start_ranks_new_items_by_title_and_description() -> None:
    items = [
        make_item("a", "Ceramic tray", "Ceramic serving platter"),
        make_item("b", "Ceramic mug", "Glazed drinkware"),
        make_item("c", "Porcelain cup", "A ceramic mug for hot beverages"),
    ]
    index = HybridIndex(items, HashingEmbedder())
    assert [hit.item.id for hit in index.search("ceramic mug", Filters(), 3, Mode.LEXICAL)] == [
        "b",
        "c",
        "a",
    ]


def test_tied_cold_start_items_use_ids_across_ingest_orders() -> None:
    items = [make_item("z", "Ceramic mug"), make_item("a", "Ceramic mug")]
    for mode in Mode:
        first = HybridIndex(items, HashingEmbedder()).search("ceramic mug", Filters(), 2, mode)
        second = HybridIndex(items[::-1], HashingEmbedder()).search(
            "ceramic mug", Filters(), 2, mode
        )
        assert first == second
        assert [hit.item.id for hit in first] == ["a", "z"]


def test_empty_index_has_no_hits_in_any_mode() -> None:
    index = HybridIndex([], HashingEmbedder())
    for mode in Mode:
        assert index.search("mug", Filters(), 5, mode) == []


def test_explain_reports_bm25_term_contributions_summing_to_score() -> None:
    index = HybridIndex(sample_items(), HashingEmbedder())
    hit = index.search("espresso", Filters(), 1, Mode.LEXICAL)[0]
    explanation = index.explain("espresso", hit.item.id)
    assert explanation.lexical_rank == 1
    assert [term.term for term in explanation.terms] == ["espresso"]
    assert abs(sum(t.contribution for t in explanation.terms) - explanation.bm25) < 1e-9
    assert abs(explanation.bm25 - hit.score) < 1e-9


def test_explain_hybrid_fused_score_matches_rrf_of_both_ranks() -> None:
    index = HybridIndex(sample_items(), HashingEmbedder())
    hit = index.search("espresso", Filters(), 1, Mode.HYBRID)[0]
    explanation = index.explain("espresso", hit.item.id)
    parts = [r for r in (explanation.lexical_rank, explanation.semantic_rank) if r is not None]
    assert parts
    assert abs(sum(1.0 / (60 + r) for r in parts) - hit.score) < 1e-12


def test_explain_unmatched_term_contributes_zero_and_has_no_rank() -> None:
    index = HybridIndex(sample_items(), HashingEmbedder())
    explanation = index.explain("zzzqx", sample_items()[0].id)
    assert explanation.lexical_rank is None
    assert explanation.bm25 == 0.0
    assert [t.contribution for t in explanation.terms] == [0.0]
