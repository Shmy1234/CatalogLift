import argparse
import json
import os
import random
import sys
from collections.abc import Sequence
from pathlib import Path
from urllib.parse import urlunsplit

from cataloglift.api import Api, run_evaluation
from cataloglift.assistant import ExtractiveModel
from cataloglift.benchmark import DEFAULT_QUERIES, BenchResult, run_benchmark
from cataloglift.domain import CatalogLiftError, Filters
from cataloglift.generate import generate_catalog, to_csv
from cataloglift.local_eval import evaluate_local
from cataloglift.payloads import eval_payload
from cataloglift.postings import stream_search
from cataloglift.retrieval import Mode
from cataloglift.server import build_server
from cataloglift.service import Catalog, load_replay, record_replay

DEFAULT_SEED = 1234
DEFAULT_COUNT = 200
DEFAULT_PORT = 8000
DEFAULT_REPEATS = 20
DEFAULT_CATALOG = Path("fixtures/demo-catalog.csv")
DEFAULT_WEB = Path("web/dist")


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="cataloglift")
    commands = parser.add_subparsers(dest="command", required=True)
    stream = commands.add_parser("search-stream")
    stream.add_argument("catalog", type=Path)
    stream.add_argument("--mode", choices=["lexical", "hybrid"], default="hybrid")
    bench = commands.add_parser("bench")
    bench.add_argument("--count", type=int, default=DEFAULT_COUNT)
    bench.add_argument("--repeats", type=int, default=DEFAULT_REPEATS)
    bench.add_argument("--json", type=Path)
    generate = commands.add_parser("generate")
    generate.add_argument("output", type=Path)
    generate.add_argument("--count", type=int, default=DEFAULT_COUNT)
    for name in ("index", "search", "report", "ask", "record"):
        command = commands.add_parser(name)
        command.add_argument("catalog", type=Path)
        if name == "search":
            command.add_argument("query")
            command.add_argument("--mode", choices=[m.value for m in Mode], default="hybrid")
        if name in ("ask", "record"):
            command.add_argument("replay", type=Path)
            command.add_argument("questions", nargs="+" if name == "record" else 1)
        if name in ("search", "ask", "record"):
            command.add_argument("--max-price", type=float)
            command.add_argument("--in-stock", action="store_true")
    serve = commands.add_parser("serve")
    serve.add_argument("catalog", type=Path, nargs="?", default=DEFAULT_CATALOG)
    serve.add_argument("--host", default="127.0.0.1")
    serve.add_argument("--port", type=int, default=DEFAULT_PORT)
    serve.add_argument("--web", type=Path, default=DEFAULT_WEB)
    evaluation = commands.add_parser("eval")
    evaluation.add_argument("--json", type=Path)
    local = commands.add_parser("eval-local")
    local.add_argument("catalog", type=Path)
    local.add_argument("labels", type=Path)
    return parser


def write(line: str) -> None:
    sys.stdout.write(line + "\n")


def run_eval(args: argparse.Namespace, seed: int) -> None:
    result = run_evaluation(seed)
    payload = eval_payload(result, seed)
    write(f"retrieval eval ({result.label}, {payload['dataset']}, k={result.k})")
    write(f"{'mode':<10}{'queries':<14}{'n':>4}{'nDCG@10':>10}{'recall@10':>11}")
    for row in result.rows:
        line = f"{row.mode:<10}{row.kind:<14}{row.queries:>4}"
        write(f"{line}{row.ndcg:>10.4f}{row.recall:>11.4f}")
    if args.json is not None:
        args.json.parent.mkdir(parents=True, exist_ok=True)
        args.json.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
        write(f"wrote {args.json}")


def bench_payload(result: BenchResult, seed: int) -> dict[str, object]:
    return {
        "label": result.label,
        "dataset": f"synthetic catalog, {result.items} items, seed {seed}",
        "items": result.items,
        "queries": result.queries,
        "repeats": result.repeats,
        "index_ms": round(result.index_ms, 3),
        "rows": [
            {
                "mode": row.mode,
                "samples": row.samples,
                "p50_ms": round(row.p50_ms, 3),
                "p95_ms": round(row.p95_ms, 3),
                "mean_ms": round(row.mean_ms, 3),
                "stdev_ms": round(row.stdev_ms, 3),
            }
            for row in result.rows
        ],
    }


def run_bench(args: argparse.Namespace, seed: int) -> None:
    items = generate_catalog(args.count, random.Random(seed))
    try:
        result = run_benchmark(items, DEFAULT_QUERIES, args.repeats)
    except ValueError as error:
        raise CatalogLiftError(str(error)) from error
    write(f"search latency ({result.label}, {result.items} synthetic items, seed {seed})")
    write(f"index build {result.index_ms:.1f} ms")
    write(f"{'mode':<10}{'n':>5}{'p50 ms':>9}{'p95 ms':>9}{'mean':>9}{'stdev':>9}")
    for row in result.rows:
        stats = f"{row.p50_ms:>9.3f}{row.p95_ms:>9.3f}{row.mean_ms:>9.3f}{row.stdev_ms:>9.3f}"
        write(f"{row.mode:<10}{row.samples:>5}{stats}")
    if args.json is not None:
        args.json.parent.mkdir(parents=True, exist_ok=True)
        args.json.write_text(json.dumps(bench_payload(result, seed), indent=2) + "\n", "utf-8")
        write(f"wrote {args.json}")


def run_serve(args: argparse.Namespace, seed: int) -> None:
    api = Api(args.catalog.read_text(encoding="utf-8"), ExtractiveModel(), seed)
    web = args.web if args.web.is_dir() else None
    with build_server(api, args.host, args.port, web) as server:
        netloc = f"{args.host}:{server.server_address[1]}"
        address = urlunsplit(("http", netloc, "", "", ""))
        write(f"CatalogLift on {address}  (web: {web or 'not built'})")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            return


def run(args: argparse.Namespace, seed: int) -> int:
    if args.command == "generate":
        items = generate_catalog(args.count, random.Random(seed))
        args.output.write_text(to_csv(items), encoding="utf-8")
        write(f"wrote {len(items)} synthetic items (seed {seed}) to {args.output}")
        return 0
    if args.command == "bench":
        run_bench(args, seed)
        return 0
    if args.command in ("eval", "serve"):
        (run_eval if args.command == "eval" else run_serve)(args, seed)
        return 0
    if args.command == "search-stream":
        for line in stream_search(args.catalog, sys.stdin, Mode(args.mode)):
            write(line)
            sys.stdout.flush()
        return 0
    catalog = Catalog.from_csv(args.catalog.read_text(encoding="utf-8"))
    return run_catalog(args, seed, catalog)


def run_catalog(args: argparse.Namespace, seed: int, catalog: Catalog) -> int:
    if args.command == "eval-local":
        labels = args.labels.read_text(encoding="utf-8-sig")
        write(json.dumps(evaluate_local(catalog, labels), indent=2))
        return 0
    filters = Filters(getattr(args, "max_price", None), getattr(args, "in_stock", False))
    if args.command == "index":
        write(f"indexed {len(catalog.items)} items, rejected {len(catalog.rejections)}")
        for rejection in catalog.rejections:
            write(f"  line {rejection.line}: {rejection.reason}")
    elif args.command == "search":
        for hit in catalog.search(args.query, filters, mode=Mode(args.mode)):
            write(f"{hit.item.id}  {hit.item.title}  {hit.item.price:.2f}  score={hit.score:.4f}")
    elif args.command == "report":
        report = catalog.report(seed)
        write(f"weak-spot report ({report.label}, seed {seed}, probed {report.probed})")
        write(f"short descriptions: {len(report.short_description_ids)}")
        write(f"duplicate title groups: {len(report.duplicate_titles)}")
        write(f"not retrieved in top 10 by own description: {len(report.unfindable_ids)}")
    elif args.command == "record":
        count = record_replay(catalog, args.questions, filters, args.replay)
        write(f"recorded {count} scripted completions (not a live model) to {args.replay}")
    else:
        answer = catalog.ask(args.questions[0], filters, load_replay(args.replay))
        write(answer.text)
        write("cited: " + (", ".join(answer.cited_ids) or "none"))
    return 0


def main(argv: Sequence[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    seed = int(os.environ.get("RANDOM_SEED", DEFAULT_SEED))
    try:
        return run(args, seed)
    except (CatalogLiftError, UnicodeDecodeError) as error:
        sys.stderr.write(f"error: {error}\n")
        return 1
    except OSError as error:
        sys.stderr.write(f"error: cannot read {error.filename}: {error.strerror}\n")
        return 1
