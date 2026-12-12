import csv
import io
import math
from collections.abc import Mapping
from dataclasses import dataclass

from cataloglift.domain import IngestError, Item, Rejection

REQUIRED = ("id", "title", "price")
OPTIONAL = ("description", "stock", "category")
DEFAULT_STOCK = 1
FIRST_DATA_LINE = 2


@dataclass(frozen=True, slots=True)
class IngestResult:
    items: tuple[Item, ...]
    rejections: tuple[Rejection, ...]


def resolve_mapping(header: list[str], mapping: Mapping[str, str] | None) -> dict[str, str]:
    chosen = {name: name for name in (*REQUIRED, *OPTIONAL)}
    chosen.update(mapping or {})
    missing = [name for name in REQUIRED if chosen[name] not in header]
    if missing:
        raise IngestError(f"missing required columns: {', '.join(missing)}")
    return {name: column for name, column in chosen.items() if column in header}


def build_item(row: Mapping[str, str], columns: Mapping[str, str]) -> Item:
    def field(name: str) -> str:
        column = columns.get(name)
        return (row.get(column) or "").strip() if column else ""

    if not field("id"):
        raise ValueError("missing id")
    if not field("title"):
        raise ValueError("missing title")
    try:
        price = float(field("price"))
    except ValueError:
        raise ValueError("non-numeric price") from None
    try:
        stock = int(field("stock")) if field("stock") else DEFAULT_STOCK
    except ValueError:
        raise ValueError("non-integer stock") from None
    if not math.isfinite(price):
        raise ValueError("non-finite price")
    if price < 0:
        raise ValueError("negative price")
    return Item(field("id"), field("title"), field("description"), price, stock, field("category"))


def parse_catalog(text: str, mapping: Mapping[str, str] | None = None) -> IngestResult:
    reader = csv.DictReader(io.StringIO(text))
    if reader.fieldnames is None:
        raise IngestError("empty catalog")
    columns = resolve_mapping(list(reader.fieldnames), mapping)
    items: list[Item] = []
    rejections: list[Rejection] = []
    seen: set[str] = set()
    for line, row in enumerate(reader, start=FIRST_DATA_LINE):
        try:
            item = build_item(row, columns)
            if item.id in seen:
                raise ValueError("duplicate id")
        except ValueError as error:
            rejections.append(Rejection(line, str(error)))
            continue
        seen.add(item.id)
        items.append(item)
    return IngestResult(tuple(items), tuple(rejections))
