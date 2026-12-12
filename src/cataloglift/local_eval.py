import csv
import io
from dataclasses import asdict

from cataloglift.domain import CatalogLiftError
from cataloglift.evaluation import TOP_K, Probe, score_mode
from cataloglift.retrieval import Mode
from cataloglift.service import Catalog


def evaluate_local(catalog: Catalog, labels: str) -> dict[str, object]:
    if catalog.rejections:
        raise CatalogLiftError("Fix rejected catalog rows before evaluation")
    ids = {item.id for item in catalog.items}
    groups: dict[str, dict[str, int]] = {}
    reader = csv.reader(io.StringIO(labels), strict=True)
    header = ["query", "id"]
    try:
        if next(reader, None) != header:
            raise CatalogLiftError("Expected query,id header")
        for row in reader:
            if len(row) != len(header):
                raise CatalogLiftError(f"Expected two fields at line {reader.line_num}")
            query, identifier = (value.strip() for value in row)
            relevant = groups.setdefault(query, {})
            if not query or identifier not in ids or identifier in relevant:
                raise CatalogLiftError(
                    f"Invalid query, unknown id or duplicate at line {reader.line_num}"
                )
            relevant[identifier] = 1
    except csv.Error as error:
        raise CatalogLiftError(f"Invalid CSV at line {reader.line_num}") from error
    if not groups:
        raise CatalogLiftError("Supply at least one query,id pair")
    probes = [Probe(query, "local", gains) for query, gains in groups.items()]
    rows = [asdict(score_mode(catalog.index, probes, mode, ("local",))[0]) for mode in Mode]
    return {"dataset": "local", "items": len(ids), "k": TOP_K, "rows": rows}
