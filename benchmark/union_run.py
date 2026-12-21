import argparse
import hashlib
import json
from time import perf_counter

import psutil
from dense_index import Dense
from prepare import ROOT, check_assets

from cataloglift.domain import Filters, Item
from cataloglift.postings import SearchIndex
from cataloglift.retrieval import HashingEmbedder, HybridIndex, Mode

DIGEST = "22e37104906a9441df5df09ccf7554f011c73b029482ad7b853deea1f7f03c8a"
SHAPE = (512, 10408, 10293)


def sample():
    check_assets()
    data = (ROOT / "pools.json").read_bytes()
    if hashlib.sha256(data).hexdigest() != DIGEST:
        raise ValueError("Unexpected sample")
    pools = json.loads(data)
    titles = {}
    for _, pool in pools:
        for key, title in pool.items():
            if titles.setdefault(key, title) != title:
                raise ValueError("Conflicting title")
    if (len(pools), sum(len(p) for _, p in pools), len(titles)) != SHAPE:
        raise ValueError("Unexpected shape")
    return pools, titles


def items(titles):
    return [Item(k, titles[k], "", 0, 1, "") for k in sorted(titles)]


def measure(name):
    pools, titles = sample()
    queries = [q for q, _ in pools]
    process = psutil.Process()
    before = process.memory_info().rss
    start = perf_counter()
    mode = Mode.LEXICAL if name == "bm25" else Mode.HYBRID
    index = Dense(titles) if name == "dense" else SearchIndex(items(titles), mode)
    build = perf_counter() - start
    after = process.memory_info().rss
    index.search("blue cup")
    passes = []
    for _ in range(3):
        rows = []
        for query in queries:
            start = perf_counter()
            ranking = index.search(query)
            rows.append((ranking, (perf_counter() - start) * 1000))
        passes.append(rows)
    peak = process.memory_info().peak_wset
    size, checks = validate(index, mode, titles, queries, passes)
    result = dict(build_s=build, before=before, after=after, peak=peak, size=size, checks=checks)
    print(name, result, flush=True)
    (ROOT / f"union-{name}.json").write_text(json.dumps(dict(result, passes=passes)))


def validate(index, mode, titles, queries, passes):
    expected = [keys for keys, _ in passes[0]]
    if any([keys for keys, _ in rows] != expected for rows in passes):
        raise ValueError("Unstable ranking")
    if isinstance(index, Dense):
        size = index.matrix.nbytes + len(json.dumps(index.keys))
        reference = [index.reference(q) for q in queries[:5]]
    else:
        size = len(json.dumps([index.words, index.features], separators=(",", ":")))
        oracle = HybridIndex(items(titles), HashingEmbedder())
        reference = [
            [h.item.id for h in oracle.search(q, Filters(), 10, mode)] for q in queries[:5]
        ]
    return size, [a == b for a, b in zip(reference, expected[:5], strict=True)]


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("method", choices=["bm25", "hybrid", "dense"])
    measure(parser.parse_args().method)
