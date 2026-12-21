import hashlib
import math
import random
from collections.abc import Iterable
from statistics import fmean

GAINS = {"E": 1.0, "S": 0.1, "C": 0.01, "I": 0.0}
Pool = tuple[str, dict[str, str]]


def choose(rows: Iterable[tuple[int, str, str]], count: int) -> list[int]:
    seen: set[int] = set()
    training: set[str] = set()
    test: dict[int, str] = {}
    for key, text, split in rows:
        if key in seen or split not in {"train", "test"} or not text or not text.strip():
            raise ValueError("Invalid or conflicting query metadata")
        seen.add(key)
        normalized = " ".join(text.casefold().split())
        if split == "train":
            training.add(normalized)
        else:
            test[key] = normalized
    eligible = [key for key, value in test.items() if value not in training]
    if not 0 < count <= len(eligible):
        raise ValueError("Insufficient eligible queries")
    return sorted(
        eligible, key=lambda k: (hashlib.sha256(f"cataloglift-v1:{k}".encode()).digest(), k)
    )[:count]


def assemble(
    query: str, rows: Iterable[tuple[str, str, str | None]]
) -> tuple[Pool, dict[str, str]]:
    titles: dict[str, str] = {}
    labels: dict[str, str] = {}
    for key, label, title in rows:
        if not key or not key.strip() or key in titles or label not in GAINS:
            raise ValueError("Invalid judgment or ambiguous product join")
        if not title or not title.strip():
            raise ValueError("Missing product title")
        titles[key] = title
        labels[key] = label
    if not titles or not query.strip():
        raise ValueError("Empty pool")
    return (query, dict(sorted(titles.items()))), labels


def order(scores: dict[str, float]) -> list[str]:
    if not all(map(math.isfinite, scores.values())):
        raise ValueError("Nonfinite score")
    return sorted(scores, key=lambda key: (-scores[key], key))


def dcg(values: list[float]) -> float:
    return sum(value / math.log2(i + 2) for i, value in enumerate(values[:10]))


def ndcg(ranking: list[str], labels: dict[str, str]) -> float:
    if len(ranking) != len(labels) or set(ranking) != labels.keys():
        raise ValueError("Ranking must be a permutation")
    gains = [GAINS[labels[key]] for key in ranking]
    ideal = dcg(sorted(gains, reverse=True))
    return dcg(gains) / ideal if ideal else 0.0


def paired(deltas: list[float]) -> tuple[float, float, float, int, int, int]:
    rng = random.Random(16)
    samples = sorted(fmean(rng.choices(deltas, k=len(deltas))) for _ in range(10000))
    return (
        fmean(deltas),
        samples[250],
        samples[9749],
        sum(d > 0 for d in deltas),
        sum(d < 0 for d in deltas),
        deltas.count(0),
    )
