import argparse
import json
from collections.abc import Callable
from importlib import import_module
from time import perf_counter

import psutil
from prepare import ROOT, check_assets

from cataloglift.domain import Filters, Item
from cataloglift.esci import Pool, order
from cataloglift.retrieval import HashingEmbedder, HybridIndex, Mode

Ranker = Callable[[Pool], list[str]]


def app(pool: Pool, mode: Mode) -> list[str]:
    query, titles = pool
    items = [Item(key, title, "", 0, 1, "") for key, title in titles.items()]
    index = HybridIndex(items, HashingEmbedder())
    ranked = [hit.item.id for hit in index.search(query, Filters(), len(items), mode)]
    return ranked + sorted(titles.keys() - set(ranked))


def neural(name: str) -> Ranker:
    np = import_module("numpy")
    ort = import_module("onnxruntime")
    tokenizer_class = import_module("tokenizers").Tokenizer

    tokenizer = tokenizer_class.from_file(str(ROOT / f"{name}.json"))
    tokenizer.enable_truncation(max_length=256)
    tokenizer.enable_padding()
    options = ort.SessionOptions()
    options.intra_op_num_threads = 4
    session = ort.InferenceSession(
        str(ROOT / f"{name}.onnx"), options, providers=["CPUExecutionProvider"]
    )

    def rank(pool: Pool) -> list[str]:
        query, titles = pool
        texts = list(titles.values())
        batch = [query, *texts] if name == "dense" else [(query, t) for t in texts]
        enc = tokenizer.encode_batch(batch)
        mask = np.array([e.attention_mask for e in enc], dtype=np.int64)
        inputs = {
            "input_ids": np.array([e.ids for e in enc], dtype=np.int64),
            "attention_mask": mask,
            "token_type_ids": np.array([e.type_ids for e in enc], dtype=np.int64),
        }
        output = session.run(None, inputs)[0]
        if name == "dense":
            vectors = (output * mask[:, :, None].astype(np.float32)).sum(axis=1)
            vectors /= mask.sum(axis=1, keepdims=True)
            vectors /= np.linalg.norm(vectors, axis=1, keepdims=True)
            scores = vectors[1:] @ vectors[0]
        else:
            scores = output[:, 0]
        return order(dict(zip(titles, scores.tolist(), strict=True)))

    return rank


def measure(name: str) -> None:
    check_assets()
    pools = json.loads((ROOT / "pools.json").read_text())
    start = perf_counter()
    if name in {"bm25", "hybrid"}:
        mode = Mode.LEXICAL if name == "bm25" else Mode.HYBRID

        def rank(pool: Pool) -> list[str]:
            return app(pool, mode)
    else:
        rank = neural(name)
    setup = perf_counter() - start
    rank(("blue", {"a": "blue cup", "b": "red cup"}))
    rows = []
    for pool in pools:
        start = perf_counter()
        ranking = rank(pool)
        rows.append((ranking, round((perf_counter() - start) * 1000, 4)))
    result = {
        "setup_s": setup,
        "peak_bytes": psutil.Process().memory_info().peak_wset,
        "rows": rows,
    }
    (ROOT / f"{name}-run.json").write_text(json.dumps(result))
    print(name, setup, result["peak_bytes"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("method", choices=["bm25", "hybrid", "dense", "cross"])
    measure(parser.parse_args().method)
