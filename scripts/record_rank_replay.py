import json
import random
from typing import cast

from cataloglift.api import Api, Request
from cataloglift.assistant import ExtractiveModel
from cataloglift.generate import generate_catalog, to_csv

SEED = 1234
COUNT = 200
LIMIT = 8
ITEM_ID = "sku-0001"


def record() -> dict[str, object]:
    api = Api(to_csv(generate_catalog(COUNT, random.Random(SEED))), ExtractiveModel(), SEED)
    frames: dict[str, object] = {}
    title = ""
    for key, query in (("typo", "ceremic mug"), ("exact", "ceramic mug")):
        ranks: dict[str, int] = {}
        for mode in ("lexical", "hybrid"):
            params = {"q": query, "mode": mode, "limit": str(LIMIT)}
            result = api.handle("GET", "/api/search", Request(params, b""))
            hits = cast(list[dict[str, dict[str, str]]], result.body["hits"])
            rank, item = next(
                (rank, hit["item"])
                for rank, hit in enumerate(hits, start=1)
                if hit["item"]["id"] == ITEM_ID
            )
            title = item["title"]
            ranks[mode] = rank
        if key == "exact" and ranks["lexical"] != ranks["hybrid"]:
            raise ValueError("The exact-query frame requires both methods to agree")
        frames[key] = {"query": query, **ranks}
    return {"seed": SEED, "items": COUNT, "limit": LIMIT, "id": ITEM_ID, "title": title, **frames}


if __name__ == "__main__":
    print(json.dumps(record(), indent=2))
