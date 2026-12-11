import json
import random
from typing import Any

from cataloglift.api import Api, Request
from cataloglift.assistant import ExtractiveModel
from cataloglift.generate import generate_catalog, to_csv

DEMO = to_csv(generate_catalog(80, random.Random(5)))


def make_api() -> Api:
    return Api(DEMO, ExtractiveModel(), 1234)


def get(api: Api, path: str, **params: str) -> tuple[int, Any]:
    response = api.handle("GET", path, Request(params, b""))
    return response.status, json.loads(json.dumps(response.body))


def post(api: Api, path: str, body: object) -> tuple[int, Any]:
    response = api.handle("POST", path, Request({}, json.dumps(body).encode()))
    return response.status, json.loads(json.dumps(response.body))


def hit_items(body: Any) -> list[Any]:
    return [hit["item"] for hit in body["hits"]]


def test_search_applies_filters_and_reports_facets() -> None:
    status, body = get(make_api(), "/api/search", q="ceramic mug", max_price="50", in_stock="1")
    assert status == 200
    items = hit_items(body)
    assert items
    assert all(float(i["price"]) <= 50 and int(i["stock"]) > 0 for i in items)
    facets = body["facets"]
    assert isinstance(facets, dict)
    assert facets["categories"]


def test_category_facet_narrows_hits_but_keeps_facet_counts() -> None:
    api = make_api()
    _, everything = get(api, "/api/search", q="ceramic")
    _, kitchen = get(api, "/api/search", q="ceramic", category="kitchen")
    assert {i["category"] for i in hit_items(kitchen)} == {"kitchen"}
    assert kitchen["facets"] == everything["facets"]


def test_empty_query_browses_catalog() -> None:
    _, body = get(make_api(), "/api/search", limit="5")
    assert body["total"] == 80
    assert len(hit_items(body)) == 5


def test_bad_parameters_are_rejected() -> None:
    api = make_api()
    assert get(api, "/api/search", q="mug", mode="magic")[0] == 400
    assert get(api, "/api/search", q="mug", max_price="cheap")[0] == 400
    assert get(api, "/api/nowhere")[0] == 404
    assert api.handle("POST", "/api/ask", Request({}, b"not json")).status == 400


def test_ask_cites_only_retrieved_items_with_fields() -> None:
    status, body = post(make_api(), "/api/ask", {"question": "ceramic mug", "in_stock": True})
    assert status == 200
    assert body["refused"] is False
    cited = body["cited"]
    assert isinstance(cited, list)
    assert cited
    assert all(int(item["stock"]) > 0 for item in cited)
    assert body["cited_fields"] == ["title", "price", "stock"]


def test_ask_refuses_without_matches() -> None:
    _, body = post(make_api(), "/api/ask", {"question": "zzqx", "max_price": 0})
    assert body["refused"] is True
    assert body["cited"] == []


def test_import_replaces_catalog_and_reports_rejections() -> None:
    api = make_api()
    text = "sku,name,cost\nA1,Red kettle,20\nA2,,5\nA3,Blue kettle,cheap\n"
    mapping = {"id": "sku", "title": "name", "price": "cost"}
    status, body = post(api, "/api/import", {"csv": text, "mapping": mapping})
    assert status == 200
    assert body["indexed"] == 1
    assert body["rejections"] == [
        {"line": 3, "reason": "missing title"},
        {"line": 4, "reason": "non-numeric price"},
    ]
    assert get(api, "/api/catalog")[1]["source"] == "upload"
    post(api, "/api/reset", {})
    assert get(api, "/api/catalog")[1]["items"] == 80


def test_import_with_missing_columns_is_a_client_error() -> None:
    status, body = post(make_api(), "/api/import", {"csv": "a,b\n1,2\n"})
    assert status == 400
    assert "missing required columns" in str(body["error"])


def test_report_and_eval_are_labelled() -> None:
    api = make_api()
    assert get(api, "/api/report")[1]["label"] == "simulated"
    status, body = get(api, "/api/eval")
    assert status == 200
    assert body["label"] == "measured"
    assert len(body["rows"]) == 12
