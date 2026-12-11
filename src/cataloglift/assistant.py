import hashlib
import json
from collections.abc import MutableMapping
from typing import Protocol

from cataloglift.domain import Answer, Filters, Hit, MissingRecordingError

REFUSAL = "I can only answer from this catalog, and nothing in it supports an answer."
RETRIEVAL_LIMIT = 5
EXTRACTIVE_CITES = 3
PROMPT_FIELDS = ("title", "price", "stock")


class Model(Protocol):
    def complete(self, prompt: str) -> str: ...


class Searcher(Protocol):
    def search(self, query: str, filters: Filters, limit: int) -> list[Hit]: ...


def prompt_key(prompt: str) -> str:
    return hashlib.sha256(prompt.encode()).hexdigest()


def build_prompt(question: str, hits: list[Hit]) -> str:
    lines = [
        f"id={hit.item.id} | {hit.item.title} | {hit.item.price:.2f} | stock={hit.item.stock}"
        for hit in hits
    ]
    return "\n".join(
        [
            "Answer the shopping question using only the catalog items below.",
            'Reply as JSON: {"answer": text, "cited_ids": [ids from the list]}.',
            f"Question: {question}",
            *lines,
        ]
    )


class ScriptedModel:
    def complete(self, prompt: str) -> str:
        first = next(line for line in prompt.splitlines() if line.startswith("id="))
        identifier, title = (part.strip() for part in first.split("|")[:2])
        answer = f"Best match: {title}."
        return json.dumps({"answer": answer, "cited_ids": [identifier.removeprefix("id=")]})


class ExtractiveModel:
    def complete(self, prompt: str) -> str:
        rows = [line for line in prompt.splitlines() if line.startswith("id=")]
        parsed = [[part.strip() for part in row.split("|")] for row in rows[:EXTRACTIVE_CITES]]
        sentences = [describe(parts) for parts in parsed]
        cited = [parts[0].removeprefix("id=") for parts in parsed]
        return json.dumps({"answer": " ".join(sentences), "cited_ids": cited})


def describe(parts: list[str]) -> str:
    title, price, stock = parts[1], parts[2], int(parts[3].removeprefix("stock="))
    availability = f"{stock} in stock" if stock > 0 else "out of stock"
    return f"{title} costs {price} ({availability})."


class RecordingModel:
    def __init__(self, inner: Model, recordings: MutableMapping[str, str]) -> None:
        self._inner = inner
        self._recordings = recordings

    def complete(self, prompt: str) -> str:
        completion = self._inner.complete(prompt)
        self._recordings[prompt_key(prompt)] = completion
        return completion


class ReplayModel:
    def __init__(self, recordings: dict[str, str]) -> None:
        self._recordings = recordings

    def complete(self, prompt: str) -> str:
        key = prompt_key(prompt)
        if key not in self._recordings:
            raise MissingRecordingError(f"no recording for prompt {key[:12]}")
        return self._recordings[key]


def refusal() -> Answer:
    return Answer(REFUSAL, (), True)


def parse_completion(raw: str, retrieved: set[str]) -> Answer:
    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        return refusal()
    if not isinstance(data, dict):
        return refusal()
    text, cited = data.get("answer"), data.get("cited_ids")
    if not isinstance(text, str) or not text.strip() or not isinstance(cited, list) or not cited:
        return refusal()
    if not all(isinstance(item, str) and item in retrieved for item in cited):
        return refusal()
    return Answer(text, tuple(cited), False)


class Assistant:
    def __init__(self, searcher: Searcher, model: Model) -> None:
        self._searcher = searcher
        self._model = model

    def ask(self, question: str, filters: Filters) -> Answer:
        hits = self._searcher.search(question, filters, RETRIEVAL_LIMIT)
        if not hits:
            return refusal()
        raw = self._model.complete(build_prompt(question, hits))
        return parse_completion(raw, {hit.item.id for hit in hits})
