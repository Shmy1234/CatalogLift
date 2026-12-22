import csv
import hashlib
import json
import math
from statistics import fmean, median

from prepare import ROOT
from union_run import sample

from cataloglift.union import counts

PASSES = 3
METHODS = ("bm25", "hybrid", "dense")


def summarize(name, labels, titles, writer):
    run = json.loads((ROOT / f"union-{name}.json").read_text())
    passes = run.pop("passes")
    if len(passes) != PASSES or not all(run["checks"]):
        raise ValueError("Check failed")
    scores = []
    times = []
    totals = []
    for i, (truth, a, b, c) in enumerate(zip(labels, *passes, strict=True), 1):
        ranking = a[0]
        if ranking != b[0] or ranking != c[0] or not set(ranking) <= titles.keys():
            raise ValueError("Ranking mismatch")
        row = counts(ranking, truth)
        ms = [a[1], b[1], c[1]]
        writer.writerow([name, i, *row, *ms])
        times.extend(ms)
        totals.append(row)
        scores.append(row[1] / row[0])
    print(name, run)
    print("counts", list(map(sum, zip(*totals, strict=True))))
    print(
        "recall, median, p95",
        fmean(scores),
        median(times),
        sorted(times)[math.ceil(0.95 * len(times)) - 1],
    )
    return scores


def report():
    pools, titles = sample()
    labels = json.loads((ROOT / "labels.json").read_bytes())
    for (_, pool), truth in zip(pools, labels, strict=True):
        if pool.keys() != truth.keys():
            raise ValueError("Mismatched judgments")
    digest = hashlib.sha256(json.dumps(labels, sort_keys=True).encode()).hexdigest()
    if digest != "71d6f82dab7d402a0723f6a087bedd50fb47b5d5faefe041ff879ded39a7da36":
        raise ValueError("Unexpected judgments")
    with (ROOT / "union.csv").open("w", newline="") as stream:
        writer = csv.writer(stream, lineterminator="\n")
        writer.writerow(
            [
                "method",
                "sample",
                "available_E",
                "E",
                "other",
                "unknown",
                "vacant",
                "ms1",
                "ms2",
                "ms3",
            ]
        )
        scores = {name: summarize(name, labels, titles, writer) for name in METHODS}
    for name in METHODS[1:]:
        deltas = [a - b for a, b in zip(scores[name], scores["bm25"], strict=True)]
        print(
            name, "W/L/T", sum(d > 0 for d in deltas), sum(d < 0 for d in deltas), deltas.count(0)
        )
        print("worst loss", deltas.index(min(deltas)) + 1, min(deltas))


if __name__ == "__main__":
    report()
