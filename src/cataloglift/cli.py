import argparse
import os
import random
import sys
from collections.abc import Sequence
from pathlib import Path

from cataloglift.domain import CatalogLiftError, Filters
from cataloglift.generate import generate_catalog, to_csv
from cataloglift.retrieval import Mode
from cataloglift.service import Catalog, load_replay, record_replay

DEFAULT_SEED = 1234
DEFAULT_COUNT = 200


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="cataloglift")
    commands = parser.add_subparsers(dest="command", required=True)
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
    return parser


def write(line: str) -> None:
    sys.stdout.write(line + "\n")


def run(args: argparse.Namespace, seed: int) -> int:
    if args.command == "generate":
        items = generate_catalog(args.count, random.Random(seed))
        args.output.write_text(to_csv(items), encoding="utf-8")
        write(f"wrote {len(items)} synthetic items (seed {seed}) to {args.output}")
        return 0
    catalog = Catalog.from_csv(args.catalog.read_text(encoding="utf-8"))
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
    except CatalogLiftError as error:
        sys.stderr.write(f"error: {error}\n")
        return 1
