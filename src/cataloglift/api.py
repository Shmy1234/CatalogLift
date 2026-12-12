import json
import math
import random
from collections.abc import Callable, Mapping
from dataclasses import dataclass, replace

from cataloglift.assistant import PROMPT_FIELDS, Model
from cataloglift.domain import CatalogLiftError, Filters, Hit
from cataloglift.evaluation import EvalResult, evaluate
from cataloglift.generate import generate_catalog
from cataloglift.payloads import (
    Payload,
    answer_payload,
    eval_payload,
    explanation_payload,
    facets_payload,
    hit_payload,
    rejection_payload,
    report_payload,
)
from cataloglift.retrieval import HashingEmbedder, HybridIndex, Mode
from cataloglift.service import Catalog

DEFAULT_PAGE = 24
MAX_PAGE = 200
EVAL_ITEMS = 400
OK = 200
BAD_REQUEST = 400
NOT_FOUND = 404
TRUE_VALUES = ("1", "true", "yes", "on")


class BadRequestError(CatalogLiftError):
    pass


@dataclass(frozen=True, slots=True)
class Request:
    params: Mapping[str, str]
    body: bytes

    def json(self) -> Mapping[str, object]:
        try:
            data = json.loads(self.body or b"{}")
        except (UnicodeDecodeError, json.JSONDecodeError):
            raise BadRequestError("body is not valid JSON") from None
        if not isinstance(data, dict):
            raise BadRequestError("body must be a JSON object")
        return data


@dataclass(frozen=True, slots=True)
class Response:
    status: int
    body: Payload


def parse_filters(values: Mapping[str, object]) -> Filters:
    raw_price = values.get("max_price")
    try:
        price = float(str(raw_price)) if raw_price not in (None, "") else None
    except ValueError:
        raise BadRequestError("max_price must be a number") from None
    if price is not None and not math.isfinite(price):
        raise BadRequestError("max_price must be finite")
    in_stock = str(values.get("in_stock", "")).lower() in TRUE_VALUES
    category = values.get("category")
    return Filters(price, in_stock, str(category) if category else None)


def parse_mode(value: str) -> Mode:
    try:
        return Mode(value)
    except ValueError:
        raise BadRequestError(f"mode must be one of {[m.value for m in Mode]}") from None


def parse_limit(value: str) -> int:
    if not value.isascii() or not value.isdecimal():
        raise BadRequestError("limit must be a positive integer")
    digits = value.lstrip("0")
    if len(digits) > len(str(MAX_PAGE)):
        return MAX_PAGE
    return max(1, min(int(digits or "0"), MAX_PAGE))


class Api:
    def __init__(self, demo_csv: str, model: Model, seed: int) -> None:
        self._demo_csv = demo_csv
        self._catalog = Catalog.from_csv(demo_csv)
        self._source = "demo"
        self._model = model
        self._seed = seed
        self._eval: Payload | None = None
        self._routes: dict[tuple[str, str], Callable[[Request], Payload]] = {
            ("GET", "/api/catalog"): self._summary,
            ("GET", "/api/search"): self._search,
            ("GET", "/api/explain"): self._explain,
            ("POST", "/api/ask"): self._ask,
            ("POST", "/api/import"): self._import,
            ("POST", "/api/reset"): self._reset,
            ("GET", "/api/report"): self._report,
            ("GET", "/api/eval"): self._evaluation,
        }

    def handle(self, method: str, path: str, request: Request) -> Response:
        route = self._routes.get((method, path))
        if route is None:
            return Response(NOT_FOUND, {"error": f"no route for {method} {path}"})
        try:
            return Response(OK, route(request))
        except CatalogLiftError as error:
            return Response(BAD_REQUEST, {"error": str(error)})

    def _summary(self, _request: Request) -> Payload:
        catalog = self._catalog
        return {
            "source": self._source,
            "items": len(catalog.items),
            "rejections": [rejection_payload(r) for r in catalog.rejections],
        }

    def _search(self, request: Request) -> Payload:
        params = request.params
        query = params.get("q", "").strip()
        filters = parse_filters(params)
        mode = parse_mode(params.get("mode", Mode.HYBRID.value))
        limit = parse_limit(params.get("limit", str(DEFAULT_PAGE)))
        matches = self._matches(query, replace(filters, category=None), mode)
        hits = matches if filters.category is None else self._matches(query, filters, mode)
        return {
            "query": query,
            "mode": mode.value,
            "total": len(hits),
            "hits": [hit_payload(hit) for hit in hits[:limit]],
            "facets": facets_payload(matches, self._catalog.items),
        }

    def _explain(self, request: Request) -> Payload:
        params = request.params
        query = params.get("q", "").strip()
        identifier = params.get("id", "")
        if not query:
            raise BadRequestError("q is required")
        items = {item.id: item for item in self._catalog.items}
        if identifier not in items:
            raise BadRequestError(f"unknown item {identifier!r}")
        filters = parse_filters(params)
        explanation = self._catalog.index.explain(query, identifier, filters)
        fused = self._matches(query, filters, Mode.HYBRID)
        hybrid = next((i for i, h in enumerate(fused, 1) if h.item.id == identifier), None)
        return explanation_payload(items[identifier], explanation, hybrid)

    def _matches(self, query: str, filters: Filters, mode: Mode) -> list[Hit]:
        catalog = self._catalog
        if not query:
            return [Hit(item, 0.0) for item in catalog.items if filters.allows(item)]
        return catalog.search(query, filters, len(catalog.items), mode)

    def _ask(self, request: Request) -> Payload:
        body = request.json()
        question = body.get("question")
        if not isinstance(question, str) or not question.strip():
            raise BadRequestError("question must be a non-empty string")
        answer = self._catalog.ask(question.strip(), parse_filters(body), self._model)
        items = {item.id: item for item in self._catalog.items}
        return answer_payload(answer, items, PROMPT_FIELDS)

    def _import(self, request: Request) -> Payload:
        body = request.json()
        text, mapping = body.get("csv"), body.get("mapping") or {}
        if not isinstance(text, str) or not text.strip():
            raise BadRequestError("csv must be a non-empty string")
        if not isinstance(mapping, dict) or not all(isinstance(v, str) for v in mapping.values()):
            raise BadRequestError("mapping must map field names to column names")
        catalog = Catalog.from_csv(text, {str(k): str(v) for k, v in mapping.items() if v})
        if catalog.items:
            self._catalog, self._source = catalog, "upload"
        return {
            "replaced": bool(catalog.items),
            "indexed": len(catalog.items),
            "rejections": [rejection_payload(r) for r in catalog.rejections],
        }

    def _reset(self, _request: Request) -> Payload:
        self._catalog, self._source = Catalog.from_csv(self._demo_csv), "demo"
        return self._summary(_request)

    def _report(self, _request: Request) -> Payload:
        items = {item.id: item for item in self._catalog.items}
        return report_payload(self._catalog.report(self._seed), items)

    def _evaluation(self, _request: Request) -> Payload:
        if self._eval is None:
            self._eval = eval_payload(run_evaluation(self._seed), self._seed)
        return self._eval


def run_evaluation(seed: int, count: int = EVAL_ITEMS) -> EvalResult:
    items = generate_catalog(count, random.Random(seed))
    index = HybridIndex(items, HashingEmbedder())
    return evaluate(items, index, random.Random(seed))
