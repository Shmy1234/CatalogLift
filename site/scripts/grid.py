import json
import random
from dataclasses import asdict
from pathlib import Path

from cataloglift.api import Api, Request
from cataloglift.assistant import ExtractiveModel
from cataloglift.generate import generate_catalog, to_csv

root = Path(__file__).resolve().parents[1]
out = root / "data/runs"
out.mkdir(exist_ok=True, parents=True)
seed = 1234
items = generate_catalog(200, random.Random(seed))
api = Api(to_csv(items), ExtractiveModel(), seed)


def get(path: str, **params: str):
    return api.handle("GET", "/api/" + path, Request(params, b"")).body


report = get("report")
for slug, query in [
    ("mug", "ceremic mug"),
    ("exact", "ceramic mug"),
    ("pack", "waterproof pack"),
    ("lamp", "compact lamp"),
]:
    ids = dict.fromkeys(
        hit["item"]["id"]
        for mode in ("hybrid", "lexical", "semantic")
        for hit in get("search", q=query, mode=mode, limit="8")["hits"]
    )
    data = {
        "id": slug,
        "query": query,
        "seed": seed,
        "rows": [get("explain", q=query, id=i) for i in ids],
    }
    (out / f"{slug}.json").write_text(json.dumps(data) + "\n", encoding="utf8")

catalog = {
    "items": [asdict(item) for item in items],
    "report": report,
    "evaluation": json.loads((root.parent / "docs/eval/results.json").read_text()),
}
(out / "catalog.json").write_text(json.dumps(catalog) + "\n", encoding="utf8")
