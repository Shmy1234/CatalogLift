import json
import random
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path

from cataloglift.assistant import Assistant, Model, RecordingModel, ReplayModel, ScriptedModel
from cataloglift.domain import Answer, Filters, Hit, Item, Rejection
from cataloglift.ingest import parse_catalog
from cataloglift.report import WeakSpotReport, weak_spots
from cataloglift.retrieval import HashingEmbedder, HybridIndex, Mode

DEFAULT_LIMIT = 5
DEFAULT_PROBES = 50


@dataclass(frozen=True, slots=True)
class Catalog:
    items: tuple[Item, ...]
    rejections: tuple[Rejection, ...]
    index: HybridIndex

    @classmethod
    def from_csv(cls, text: str, mapping: Mapping[str, str] | None = None) -> "Catalog":
        result = parse_catalog(text, mapping)
        return cls(result.items, result.rejections, HybridIndex(result.items, HashingEmbedder()))

    def search(
        self,
        query: str,
        filters: Filters,
        limit: int = DEFAULT_LIMIT,
        mode: Mode = Mode.HYBRID,
    ) -> list[Hit]:
        return self.index.search(query, filters, limit, mode)

    def report(self, seed: int, probes: int = DEFAULT_PROBES) -> WeakSpotReport:
        return weak_spots(self.items, self.index, random.Random(seed), probes)

    def ask(self, question: str, filters: Filters, model: Model) -> Answer:
        return Assistant(self.index, model).ask(question, filters)


def load_replay(path: Path) -> ReplayModel:
    return ReplayModel(json.loads(path.read_text(encoding="utf-8")))


def record_replay(catalog: Catalog, questions: list[str], filters: Filters, path: Path) -> int:
    recordings: dict[str, str] = {}
    model = RecordingModel(ScriptedModel(), recordings)
    for question in questions:
        catalog.ask(question, filters, model)
    path.write_text(json.dumps(recordings, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    return len(recordings)
