from collections.abc import Mapping, Sequence

from cataloglift.domain import Answer, Hit, Item, Rejection
from cataloglift.evaluation import EvalResult
from cataloglift.report import WeakSpotReport
from cataloglift.retrieval import RRF_K, Explanation

Payload = dict[str, object]


def item_payload(item: Item) -> Payload:
    return {
        "id": item.id,
        "title": item.title,
        "description": item.description,
        "price": item.price,
        "stock": item.stock,
        "category": item.category,
    }


def hit_payload(hit: Hit) -> Payload:
    return {"item": item_payload(hit.item), "score": round(hit.score, 6)}


def rejection_payload(rejection: Rejection) -> Payload:
    return {"line": rejection.line, "reason": rejection.reason}


def facets_payload(matches: Sequence[Hit], items: Sequence[Item]) -> Payload:
    counts: dict[str, int] = {}
    for hit in matches:
        counts[hit.item.category] = counts.get(hit.item.category, 0) + 1
    prices = [item.price for item in items] or [0.0]
    return {
        "categories": [{"name": name, "count": counts[name]} for name in sorted(counts)],
        "price": {"min": min(prices), "max": max(prices)},
        "in_stock": sum(1 for hit in matches if hit.item.stock > 0),
    }


def answer_payload(answer: Answer, items: Mapping[str, Item], fields: Sequence[str]) -> Payload:
    cited = [items[identifier] for identifier in answer.cited_ids if identifier in items]
    return {
        "answer": answer.text,
        "refused": answer.refused,
        "cited": [item_payload(item) for item in cited],
        "cited_fields": list(fields),
        "model": "extractive: deterministic template over retrieved items, no live model",
    }


def report_payload(report: WeakSpotReport, items: Mapping[str, Item]) -> Payload:
    def brief(identifier: str) -> Payload:
        item = items[identifier]
        return {"id": item.id, "title": item.title, "description": item.description}

    return {
        "label": report.label,
        "probed": report.probed,
        "short_descriptions": [brief(i) for i in report.short_description_ids],
        "duplicate_titles": [[brief(i) for i in group] for group in report.duplicate_titles],
        "unfindable": [brief(i) for i in report.unfindable_ids],
    }


def eval_payload(result: EvalResult, seed: int) -> Payload:
    return {
        "label": result.label,
        "dataset": f"synthetic catalog, {result.items} items, seed {seed}",
        "k": result.k,
        "rows": [
            {
                "mode": row.mode,
                "kind": row.kind,
                "queries": row.queries,
                "ndcg": round(row.ndcg, 4),
                "recall": round(row.recall, 4),
            }
            for row in result.rows
        ],
    }


def explanation_payload(item: Item, explanation: Explanation, hybrid_rank: int | None) -> Payload:
    ranks = (explanation.lexical_rank, explanation.semantic_rank)
    fused = sum(1.0 / (RRF_K + rank) for rank in ranks if rank is not None)
    return {
        "item": item_payload(item),
        "terms": [
            {
                "term": t.term,
                "occurrences": t.occurrences,
                "contribution": round(t.contribution, 6),
            }
            for t in explanation.terms
        ],
        "bm25": {"score": round(explanation.bm25, 6), "rank": explanation.lexical_rank},
        "semantic": {"cosine": round(explanation.cosine, 6), "rank": explanation.semantic_rank},
        "hybrid": {"score": round(fused, 6), "rank": hybrid_rank, "rrf_k": RRF_K},
    }
