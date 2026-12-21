import csv
import json
from collections import defaultdict
from collections.abc import Iterable, Iterator, Sequence
from pathlib import Path

from cataloglift.domain import CatalogLiftError, Item
from cataloglift.ingest import parse_catalog
from cataloglift.retrieval import (
    CANDIDATE_POOL,
    SEMANTIC_MIN_SCORE,
    Bm25Index,
    HashingEmbedder,
    Mode,
    item_text,
    reciprocal_rank_fusion,
    tokenize,
)

Posting = list[tuple[str, float]]


def accumulate(lists: Iterable[tuple[Posting, float]]) -> Posting:
    scores: dict[str, float] = defaultdict(float)
    for entries, weight in lists:
        for key, value in entries:
            scores[key] += value * weight
    return sorted(scores.items(), key=lambda pair: (-pair[1], pair[0]))


class SearchIndex:
    def __init__(self, items: Sequence[Item], mode: Mode) -> None:
        if mode not in (Mode.LEXICAL, Mode.HYBRID):
            raise ValueError("Unsupported search mode")
        if len({item.id for item in items}) != len(items):
            raise ValueError("Duplicate product")
        self.mode = mode
        self.words: dict[str, Posting] = defaultdict(list)
        self.features: dict[int, Posting] = defaultdict(list)
        self.embedder = HashingEmbedder()
        corpus = Bm25Index(items)
        for item in items:
            text = item_text(item)
            for term in dict.fromkeys(tokenize(text)):
                self.words[term].append((item.id, corpus.score([term], item.id)))
            if mode is Mode.HYBRID:
                for i, value in enumerate(self.embedder.embed(text)):
                    if value:
                        self.features[i].append((item.id, value))

    def search(self, query: str) -> list[str]:
        if not query.strip():
            raise ValueError("Empty query")
        lexical = accumulate((self.words.get(term, []), 1.0) for term in tokenize(query))
        words = [key for key, _ in lexical]
        if self.mode is Mode.LEXICAL:
            return words[:10]
        vector = self.embedder.embed(query)
        semantic = accumulate((self.features.get(i, []), v) for i, v in enumerate(vector) if v)
        matches = [key for key, score in semantic if score >= SEMANTIC_MIN_SCORE]
        fused = reciprocal_rank_fusion([words, matches[:CANDIDATE_POOL]])
        return [key for key, _ in fused[:10]]


def stream_search(path: Path, queries: Iterable[str], mode: Mode) -> Iterator[str]:
    previous = None
    index = None
    for query in queries:
        try:
            snapshot = path.read_bytes()
            if index is None or snapshot != previous:
                parsed = parse_catalog(snapshot.decode("utf-8-sig"))
                if parsed.rejections or not parsed.items:
                    raise ValueError("Invalid catalog rows")
                index = SearchIndex(parsed.items, mode)
                previous = snapshot
            yield json.dumps(index.search(query.strip()))
        except (OSError, csv.Error, CatalogLiftError, ValueError) as error:
            previous = index = None
            yield json.dumps({"error": str(error)})
