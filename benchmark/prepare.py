import hashlib
import json
from collections import defaultdict
from pathlib import Path

import duckdb

from cataloglift.esci import Pool, assemble, choose

ROOT = Path("artifacts/esci")


def check_assets() -> None:
    assets = Path("benchmark/assets.json")
    for name, (_, expected) in json.loads(assets.read_text()).items():
        with (ROOT / name).open("rb") as stream:
            if hashlib.file_digest(stream, "sha256").hexdigest() != expected:
                raise ValueError(f"Hash mismatch: {name}")


def load_pools(
    db: duckdb.DuckDBPyConnection, count: int
) -> tuple[tuple[Pool, ...], tuple[dict[str, str], ...]]:
    db.execute("""create temp view task_one as select * from examples
                  where product_locale='us' and small_version=1""")
    rows = db.execute("select distinct query_id, query, split from task_one").fetchall()
    keys = choose(rows, count)
    queries = {k: text for k, text, _ in rows}
    db.execute("create temp table selected as select unnest(?) as query_id", [keys])
    joined = db.execute("""
        select e.query_id,e.product_id,e.esci_label,p.product_title
        from task_one e join selected using(query_id)
        left join products p using(product_locale,product_id)
        where e.split='test'
    """).fetchall()
    groups = defaultdict(list)
    for key, product, label, title in joined:
        groups[key].append((product, label, title))
    pools, labels = zip(*(assemble(queries[k], groups[k]) for k in keys), strict=True)
    train = db.execute("select distinct product_id from task_one where split='train'")
    products = {row[0] for row in train.fetchall()}
    ids = {p for _, pool in pools for p in pool}
    training = {" ".join(t.casefold().split()) for _, t, s in rows if s == "train"}
    tests = [" ".join(t.casefold().split()) for _, t, s in rows if s == "test"]
    print("test, excluded", len(tests), sum(t in training for t in tests))
    print("pairs, unique products, reused", len(joined), len(ids), len(ids & products))
    print("sample digest", hashlib.sha256(json.dumps(keys).encode()).hexdigest())

    return pools, labels


def prepare() -> None:
    check_assets()
    db = duckdb.connect()
    db.execute("create view examples as select * from 'artifacts/esci/examples.parquet'")
    db.execute("create view products as select * from 'artifacts/esci/products.parquet'")
    pools, labels = load_pools(db, 512)
    (ROOT / "pools.json").write_text(json.dumps(pools))
    (ROOT / "labels.json").write_text(json.dumps(labels))


if __name__ == "__main__":
    prepare()
