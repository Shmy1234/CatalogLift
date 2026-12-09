import random

from cataloglift.generate import generate_catalog, to_csv
from cataloglift.ingest import parse_catalog
from cataloglift.report import weak_spots
from cataloglift.retrieval import HashingEmbedder, HybridIndex
from tests.support import make_item


def test_generation_is_seeded_and_round_trips() -> None:
    first = generate_catalog(60, random.Random(7))
    assert first == generate_catalog(60, random.Random(7))
    assert first != generate_catalog(60, random.Random(8))
    parsed = parse_catalog(to_csv(first))
    assert parsed.rejections == ()
    assert list(parsed.items) == first


def test_report_flags_short_descriptions_and_duplicates() -> None:
    items = [
        make_item("1", "Blue lamp", "A tall blue lamp for reading beside the bed at night"),
        make_item("2", "Red chair", "short"),
        make_item("3", "Green desk", "A wide green desk with two drawers for the study"),
        make_item("4", "Green desk", "Another wide green desk with a shelf for the study room"),
    ]
    index = HybridIndex(items, HashingEmbedder())
    report = weak_spots(items, index, random.Random(1), 10)
    assert report.short_description_ids == ("2",)
    assert report.duplicate_titles == (("3", "4"),)
    assert report.label == "simulated"


def test_report_is_reproducible_for_a_seed() -> None:
    items = generate_catalog(80, random.Random(3))
    index = HybridIndex(items, HashingEmbedder())
    first = weak_spots(items, index, random.Random(5), 30)
    second = weak_spots(items, index, random.Random(5), 30)
    assert first == second
    assert first.probed == 30
