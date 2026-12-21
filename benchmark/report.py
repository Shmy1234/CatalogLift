import csv
import json
import math
from statistics import fmean, median

from prepare import ROOT

from cataloglift.esci import ndcg, paired

METHODS = ("bm25", "hybrid", "dense", "cross")


def summarize(rows: list[dict[str, float]]) -> None:
    print("queries", len(rows))
    for method in METHODS:
        print(method, fmean(row[method] for row in rows))
    for base in ("bm25", "hybrid"):
        for method in METHODS[METHODS.index(base) + 1 :]:
            print(method, base, paired([row[method] - row[base] for row in rows]))


def report() -> None:
    labels = json.loads((ROOT / "labels.json").read_text())
    rows: list[dict[str, float]] = [
        {"size": len(pool), "has_exact": int("E" in pool.values())} for pool in labels
    ]
    print("zero ideal", sum(set(pool.values()) == {"I"} for pool in labels))
    for method in METHODS:
        run = json.loads((ROOT / f"{method}-run.json").read_text())
        for row, pool, (ranking, elapsed) in zip(rows, labels, run["rows"], strict=True):
            row[method] = ndcg(ranking, pool)
            row[f"{method}_ms"] = elapsed
        times = sorted(row[f"{method}_ms"] for row in rows)
        print(
            method,
            run["setup_s"],
            run["peak_bytes"] / 2**20,
            median(times),
            times[math.ceil(0.95 * len(times)) - 1],
        )
    with (ROOT / "observations.csv").open("w", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=list(rows[0]), lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)
    summarize(rows)
    summarize([row for row in rows if row["has_exact"]])


if __name__ == "__main__":
    report()
