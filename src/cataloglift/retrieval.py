import hashlib
import math
import re
from collections import Counter
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from enum import Enum
from typing import Protocol

from cataloglift.domain import Filters, Hit, Item

TOKEN_PATTERN = re.compile(r"\w+")
RRF_K = 60
BM25_K1 = 1.5
BM25_B = 0.75
EMBEDDING_DIMENSION = 256
NGRAM_SIZE = 3
SEMANTIC_MIN_SCORE = 0.2
CANDIDATE_POOL = 50


class Mode(Enum):
    LEXICAL = "lexical"
    SEMANTIC = "semantic"
    HYBRID = "hybrid"


@dataclass(frozen=True, slots=True)
class TermContribution:
    term: str
    occurrences: int
    contribution: float


@dataclass(frozen=True, slots=True)
class Explanation:
    terms: tuple[TermContribution, ...]
    bm25: float
    lexical_rank: int | None
    cosine: float
    semantic_rank: int | None


def rank_of(identifier: str, ranking: Sequence[tuple[str, float]]) -> int | None:
    for position, (key, _) in enumerate(ranking, start=1):
        if key == identifier:
            return position
    return None


class Embedder(Protocol):
    def embed(self, text: str) -> tuple[float, ...]: ...


def tokenize(text: str) -> list[str]:
    return TOKEN_PATTERN.findall(text.lower())


def reciprocal_rank_fusion(rankings: Iterable[Sequence[str]]) -> list[tuple[str, float]]:
    scores: dict[str, float] = {}
    for ranking in rankings:
        for position, identifier in enumerate(ranking, start=1):
            scores[identifier] = scores.get(identifier, 0.0) + 1.0 / (RRF_K + position)
    return sorted(scores.items(), key=lambda pair: (-pair[1], pair[0]))


class HashingEmbedder:
    def __init__(self, dimension: int = EMBEDDING_DIMENSION) -> None:
        self._dimension = dimension

    def embed(self, text: str) -> tuple[float, ...]:
        vector = [0.0] * self._dimension
        for feature in self._features(text):
            digest = hashlib.blake2b(feature.encode(), digest_size=8).digest()
            number = int.from_bytes(digest, "big")
            sign = 1.0 if number & 1 else -1.0
            vector[(number >> 1) % self._dimension] += sign
        norm = math.sqrt(sum(value * value for value in vector))
        if norm == 0.0:
            return tuple(vector)
        return tuple(value / norm for value in vector)

    @staticmethod
    def _features(text: str) -> list[str]:
        features: list[str] = []
        for token in tokenize(text):
            padded = f"^{token}$"
            features.extend(
                padded[start : start + NGRAM_SIZE]
                for start in range(max(1, len(padded) - NGRAM_SIZE + 1))
            )
        return features


def item_text(item: Item) -> str:
    return f"{item.title} {item.title} {item.category} {item.description}"


class Bm25Index:
    def __init__(self, items: Sequence[Item]) -> None:
        self._documents = {item.id: Counter(tokenize(item_text(item))) for item in items}
        self._lengths = {key: sum(counts.values()) for key, counts in self._documents.items()}
        total = sum(self._lengths.values())
        self._average = total / len(items) if items else 0.0
        frequency: Counter[str] = Counter()
        for counts in self._documents.values():
            frequency.update(counts.keys())
        count = len(items)
        self._idf = {
            term: math.log(1.0 + (count - seen + 0.5) / (seen + 0.5))
            for term, seen in frequency.items()
        }

    def score(self, query_terms: Sequence[str], identifier: str) -> float:
        return sum(t.contribution for t in self.contributions(query_terms, identifier))

    def contributions(self, query_terms: Sequence[str], identifier: str) -> list[TermContribution]:
        counts = self._documents[identifier]
        length = self._lengths[identifier]
        result = []
        for term in query_terms:
            occurrences = counts.get(term, 0)
            value = 0.0
            if occurrences:
                norm = occurrences + BM25_K1 * (1 - BM25_B + BM25_B * length / self._average)
                value = self._idf[term] * occurrences * (BM25_K1 + 1) / norm
            result.append(TermContribution(term, occurrences, value))
        return result


def cosine(left: Sequence[float], right: Sequence[float]) -> float:
    return sum(a * b for a, b in zip(left, right, strict=True))


class HybridIndex:
    def __init__(self, items: Sequence[Item], embedder: Embedder) -> None:
        self._items = {item.id: item for item in items}
        self._order = [item.id for item in items]
        self._embedder = embedder
        self._bm25 = Bm25Index(items)
        self._vectors = {item.id: embedder.embed(item_text(item)) for item in items}

    def search(
        self,
        query: str,
        filters: Filters,
        limit: int,
        mode: Mode = Mode.HYBRID,
    ) -> list[Hit]:
        eligible = [key for key in self._order if filters.allows(self._items[key])]
        if mode is Mode.LEXICAL:
            scored = self._lexical(query, eligible)
        elif mode is Mode.SEMANTIC:
            scored = self._semantic(query, eligible)
        else:
            scored = reciprocal_rank_fusion(
                [
                    [key for key, _ in self._lexical(query, eligible)],
                    [key for key, _ in self._semantic(query, eligible)],
                ]
            )
        return [Hit(self._items[key], score) for key, score in scored[:limit]]

    def explain(self, query: str, identifier: str, filters: Filters | None = None) -> Explanation:
        active = filters or Filters()
        eligible = [key for key in self._order if active.allows(self._items[key])]
        terms = tuple(self._bm25.contributions(tokenize(query), identifier))
        vector = self._embedder.embed(query)
        return Explanation(
            terms=terms,
            bm25=sum(t.contribution for t in terms),
            lexical_rank=rank_of(identifier, self._lexical(query, eligible)),
            cosine=cosine(vector, self._vectors[identifier]),
            semantic_rank=rank_of(identifier, self._semantic(query, eligible)),
        )

    def _lexical(self, query: str, eligible: Sequence[str]) -> list[tuple[str, float]]:
        terms = tokenize(query)
        scored = [(key, self._bm25.score(terms, key)) for key in eligible]
        return sorted(((k, s) for k, s in scored if s > 0.0), key=lambda p: (-p[1], p[0]))

    def _semantic(self, query: str, eligible: Sequence[str]) -> list[tuple[str, float]]:
        vector = self._embedder.embed(query)
        active = [(i, value) for i, value in enumerate(vector) if value]
        scored = []
        for key in eligible:
            document = self._vectors[key]
            scored.append((key, sum(value * document[i] for i, value in active)))
        kept = [(k, s) for k, s in scored if s >= SEMANTIC_MIN_SCORE]
        return sorted(kept, key=lambda p: (-p[1], p[0]))[:CANDIDATE_POOL]
