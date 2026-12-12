import statistics
import time
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from functools import partial

from cataloglift.domain import Filters, Item
from cataloglift.retrieval import HashingEmbedder, HybridIndex, Mode

LABEL = "measured"
DEFAULT_QUERIES = ("ceramic mug", "ceremic mug", "desk lamp", "wool blanket", "steel bottle")
RESULT_LIMIT = 10
MS = 1000.0

Clock = Callable[[], float]


@dataclass(frozen=True, slots=True)
class LatencyRow:
    mode: str
    samples: int
    p50_ms: float
    p95_ms: float
    mean_ms: float
    stdev_ms: float


@dataclass(frozen=True, slots=True)
class BenchResult:
    items: int
    queries: int
    repeats: int
    index_ms: float
    rows: tuple[LatencyRow, ...]
    label: str


def percentile(values: Sequence[float], rank: float) -> float:
    if not values:
        raise ValueError("percentile of no samples")
    ordered = sorted(values)
    position = (len(ordered) - 1) * rank / 100
    low = int(position)
    high = min(low + 1, len(ordered) - 1)
    return ordered[low] + (ordered[high] - ordered[low]) * (position - low)


def timed(clock: Clock, action: Callable[[], object]) -> float:
    start = clock()
    action()
    return (clock() - start) * MS


def latency_row(mode: Mode, samples: Sequence[float]) -> LatencyRow:
    spread = statistics.stdev(samples) if len(samples) > 1 else 0.0
    return LatencyRow(
        mode.value,
        len(samples),
        percentile(samples, 50),
        percentile(samples, 95),
        statistics.fmean(samples),
        spread,
    )


def run_benchmark(
    items: Sequence[Item],
    queries: Sequence[str],
    repeats: int,
    clock: Clock = time.perf_counter,
) -> BenchResult:
    if repeats < 1 or not queries:
        raise ValueError("benchmark needs at least one query and one repeat")
    holder: list[HybridIndex] = []
    index_ms = timed(clock, lambda: holder.append(HybridIndex(items, HashingEmbedder())))
    index = holder[0]
    rows = []
    for mode in (Mode.LEXICAL, Mode.SEMANTIC, Mode.HYBRID):
        samples = [
            timed(clock, partial(index.search, query, Filters(), RESULT_LIMIT, mode))
            for _ in range(repeats)
            for query in queries
        ]
        rows.append(latency_row(mode, samples))
    return BenchResult(len(items), len(queries), repeats, index_ms, tuple(rows), LABEL)
