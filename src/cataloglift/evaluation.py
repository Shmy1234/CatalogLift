import math
import random
from collections.abc import Mapping, Sequence
from dataclasses import dataclass

from cataloglift.domain import Filters, Item
from cataloglift.retrieval import HybridIndex, Mode, tokenize

TOP_K = 10
EXACT_GAIN = 2
NOUN_GAIN = 1
MIN_TYPO_LENGTH = 4
LABEL = "measured"
KINDS = ("exact", "noun", "typo", "typo-noun")


@dataclass(frozen=True, slots=True)
class Probe:
    query: str
    kind: str
    relevant: Mapping[str, int]


@dataclass(frozen=True, slots=True)
class EvalRow:
    mode: str
    kind: str
    queries: int
    ndcg: float
    recall: float


@dataclass(frozen=True, slots=True)
class EvalResult:
    rows: tuple[EvalRow, ...]
    items: int
    k: int
    label: str


def ndcg_at_k(ranking: Sequence[str], relevant: Mapping[str, int], k: int) -> float:
    gains = [relevant.get(identifier, 0) for identifier in ranking[:k]]
    ideal = sorted(relevant.values(), reverse=True)[:k]
    ideal_dcg = discounted(ideal)
    return discounted(gains) / ideal_dcg if ideal_dcg else 0.0


def discounted(gains: Sequence[int]) -> float:
    return sum(gain / math.log2(position + 2) for position, gain in enumerate(gains))


def recall_at_k(ranking: Sequence[str], relevant: Mapping[str, int], k: int) -> float:
    found = sum(1 for identifier in ranking[:k] if relevant.get(identifier, 0) > 0)
    return found / min(len(relevant), k) if relevant else 0.0


def typo(word: str, rng: random.Random) -> str:
    if len(word) < MIN_TYPO_LENGTH:
        return word
    position = rng.randrange(1, len(word) - 1)
    return word[:position] + word[position + 1 :]


def title_parts(item: Item) -> tuple[str, str]:
    words = tokenize(item.title)
    return (" ".join(words[:-1]), words[-1]) if words else ("", "")


def judgements(items: Sequence[Item], adjective: str, noun: str) -> dict[str, int]:
    gains: dict[str, int] = {}
    for item in items:
        item_adjective, item_noun = title_parts(item)
        if item_noun != noun:
            continue
        exact = adjective and item_adjective == adjective
        gains[item.id] = EXACT_GAIN if exact else NOUN_GAIN
    return gains


def build_probes(items: Sequence[Item], rng: random.Random) -> list[Probe]:
    pairs = sorted({title_parts(item) for item in items if item.title})
    nouns = sorted({noun for _, noun in pairs})
    probes = [Probe(f"{a} {n}", "exact", judgements(items, a, n)) for a, n in pairs]
    probes += [Probe(n, "noun", judgements(items, "", n)) for n in nouns]
    probes += [
        Probe(f"{typo(a, rng)} {typo(n, rng)}", "typo", judgements(items, a, n)) for a, n in pairs
    ]
    probes += [Probe(typo(n, rng), "typo-noun", judgements(items, "", n)) for n in nouns]
    return probes


def score_mode(
    index: HybridIndex, probes: Sequence[Probe], mode: Mode, kinds: Sequence[str] = KINDS
) -> list[EvalRow]:
    rows: list[EvalRow] = []
    for kind in kinds:
        chosen = [probe for probe in probes if probe.kind == kind]
        rankings = [
            [hit.item.id for hit in index.search(probe.query, Filters(), TOP_K, mode)]
            for probe in chosen
        ]
        ndcg = [ndcg_at_k(r, p.relevant, TOP_K) for r, p in zip(rankings, chosen, strict=True)]
        recall = [recall_at_k(r, p.relevant, TOP_K) for r, p in zip(rankings, chosen, strict=True)]
        count = max(len(chosen), 1)
        rows.append(EvalRow(mode.value, kind, len(chosen), sum(ndcg) / count, sum(recall) / count))
    return rows


def evaluate(items: Sequence[Item], index: HybridIndex, rng: random.Random) -> EvalResult:
    probes = build_probes(items, rng)
    rows = [row for mode in Mode for row in score_mode(index, probes, mode)]
    return EvalResult(tuple(rows), len(items), TOP_K, LABEL)
