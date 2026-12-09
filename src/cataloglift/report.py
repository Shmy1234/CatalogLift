import random
from collections import defaultdict
from collections.abc import Sequence
from dataclasses import dataclass

from cataloglift.domain import Filters, Item
from cataloglift.retrieval import HybridIndex, tokenize

SHORT_DESCRIPTION_WORDS = 5
PROBE_WORDS = 6
TOP_K = 10
LABEL = "simulated"


@dataclass(frozen=True, slots=True)
class WeakSpotReport:
    short_description_ids: tuple[str, ...]
    duplicate_titles: tuple[tuple[str, ...], ...]
    unfindable_ids: tuple[str, ...]
    probed: int
    label: str


def probe_query(item: Item) -> str:
    return " ".join(tokenize(item.description)[:PROBE_WORDS])


def weak_spots(
    items: Sequence[Item],
    index: HybridIndex,
    rng: random.Random,
    probe_count: int,
) -> WeakSpotReport:
    short = tuple(
        item.id for item in items if len(tokenize(item.description)) < SHORT_DESCRIPTION_WORDS
    )
    by_title: dict[str, list[str]] = defaultdict(list)
    for item in items:
        by_title[item.title.strip().lower()].append(item.id)
    duplicates = tuple(tuple(ids) for ids in by_title.values() if len(ids) > 1)
    probeable = [item for item in items if item.id not in short]
    sample = rng.sample(probeable, min(probe_count, len(probeable)))
    unfindable = tuple(
        item.id
        for item in sample
        if item.id not in {h.item.id for h in index.search(probe_query(item), Filters(), TOP_K)}
    )
    return WeakSpotReport(short, duplicates, tuple(sorted(unfindable)), len(sample), LABEL)
