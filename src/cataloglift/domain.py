from dataclasses import dataclass


class CatalogLiftError(Exception):
    pass


class IngestError(CatalogLiftError):
    pass


class MissingRecordingError(CatalogLiftError):
    pass


@dataclass(frozen=True, slots=True)
class Item:
    id: str
    title: str
    description: str
    price: float
    stock: int
    category: str


@dataclass(frozen=True, slots=True)
class Filters:
    max_price: float | None = None
    in_stock_only: bool = False
    category: str | None = None

    def allows(self, item: Item) -> bool:
        if self.max_price is not None and item.price > self.max_price:
            return False
        if self.category is not None and item.category != self.category:
            return False
        return not (self.in_stock_only and item.stock <= 0)


@dataclass(frozen=True, slots=True)
class Hit:
    item: Item
    score: float


@dataclass(frozen=True, slots=True)
class Rejection:
    line: int
    reason: str


@dataclass(frozen=True, slots=True)
class Answer:
    text: str
    cited_ids: tuple[str, ...]
    refused: bool
