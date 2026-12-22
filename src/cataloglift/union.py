from collections.abc import Mapping, Sequence

K = 10


def counts(ranking: Sequence[str], labels: Mapping[str, str]) -> tuple[int, int, int, int, int]:
    if len(set(ranking)) != len(ranking) or len(ranking) > K:
        raise ValueError("Invalid ranking")
    total = list(labels.values()).count("E")
    if not total or not set(labels.values()) <= set("ESCI"):
        raise ValueError("Invalid judgments")
    judged = [labels[key] for key in ranking if key in labels]
    hits = judged.count("E")
    return total, hits, len(judged) - hits, len(ranking) - len(judged), K - len(ranking)
