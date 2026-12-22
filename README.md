# CatalogLift | Search before the first click

CatalogLift searches product CSVs without click history. Compare keyword and character matches, inspect rejected rows and trace answers to retrieved products. Built by [Sahil Regonda](https://github.com/Shmy1234).

## When does hybrid help?

**Hybrid ordered judged products better on average, but BM25 found more known Exact matches in a wider search and cost less on CPU.** Both experiments used titles for the same 512 held-out Amazon ESCI US queries.

**Reranking.** Each query came with its own fixed pool of judged products. Mean nDCG@10 rose from 0.6955 for BM25 to 0.7101 for hybrid, though hybrid lost on 209 queries. MiniLM embeddings scored 0.7180 and a MiniLM cross-encoder scored 0.7234. The cross-encoder only reranked these pools. [Ranking study and paired intervals](docs/eval/esci.md) | [Per-query scores](docs/eval/esci.csv)

**Retrieval.** Each query now searched all 10,293 distinct products drawn from those pools. Recall@10 measures the fraction of each query's known Exact matches found in the top ten, averaged across queries.

| Method | Judged Exact recall@10 | Unjudged hits | Build (s) | Warm median / p95 (ms) |
| --- | ---: | ---: | ---: | ---: |
| BM25 | 0.5025 | 1,471 | 1.5694 | 0.472 / 9.496 |
| Hybrid | 0.4824 | 1,803 | 8.5153 | 97.453 / 169.997 |
| Cached MiniLM embeddings | 0.5152 | 1,561 | 111.0507 | 9.940 / 14.794 |

Hybrid lost to BM25 on recall for 135 queries. It returned more unjudged products, whose relevance is unknown. Only 10,408 query-product pairs had labels. Neither study measures whole-catalog recall or sales impact.

The [CPU study](docs/eval/union.md) measured one build and three sequential warm passes per method on a Ryzen 7 5825U. [Query timings](docs/eval/union.csv) exclude reading the CSV. Both neural models are benchmark-only. MiniLM cached product embeddings for retrieval and recomputed them per pool for reranking.

## Try a changing CSV in one process

Run this in PowerShell from the checkout with Python 3.11 and the Windows Python launcher. It installs into a new temporary environment outside the checkout. Pip may need network access for build tools.

```powershell
$repo = (Get-Location).Path
$demo = New-Item -ItemType Directory (Join-Path $env:TEMP ([guid]::NewGuid()))
Set-Location $demo.FullName
py -3.11 -m venv env
.\env\Scripts\python.exe -m pip install $repo
@'
from pathlib import Path
from subprocess import PIPE, Popen

with Popen([r"env\Scripts\cataloglift.exe", "search-stream", "catalog.csv",
            "--mode", "hybrid"], stdin=PIPE, stdout=PIPE, text=True) as cli:
    for sku, price in [("a", "12"), ("b", "12"), ("b", "bad"), ("c", "14")]:
        Path("catalog.csv").write_text(
            "id,title,description,price,stock,category\n"
            f"{sku},Ceramic mug,Blue mug,{price},3,kitchen\n", encoding="utf-8")
        print("mug", file=cli.stdin, flush=True)
        print(cli.stdout.readline().strip())
    cli.stdin.close()
'@ | .\env\Scripts\python.exe -
```

Each line answers the same query. Changing the ID replaces the first result. A bad price causes an error instead of a stale hit. Repairing the row restores search without restarting.

```text
["a"]
["b"]
{"error": "Invalid catalog rows"}
["c"]
```

For interactive use in the same directory, run `.\env\Scripts\cataloglift.exe search-stream catalog.csv --mode lexical` for BM25 or use `--mode hybrid`. Enter one query per line. [The stream](src/cataloglift/postings.py) reads the entire file each time, reuses postings for identical bytes and clears the cache on errors. Use atomic file replacement to avoid partial reads.

## How it works

[BM25](https://doi.org/10.1561/1500000019) scores words. CatalogLift adds a second ranking by cosine similarity of signed, hashed character trigrams. [Reciprocal rank fusion](https://doi.org/10.1145/1571941.1572114) combines positions across those lists. [The implementation](src/cataloglift/retrieval.py) caps character candidates at 50. The stream caches term scores and nonzero feature coordinates, but overlapping character lists can still require extensive accumulation and sorting.

In the [synthetic typo check](docs/eval/results.json), hybrid scored 0.8216 versus BM25's 0.0422 nDCG@10 on two-word typos. For exact adjective and noun pairs it fell to 0.8827 versus 0.9177. These labels come from generated attributes.

## Explore the dashboard

Run `node demo.mjs` from the checkout with Node.js 22+, npm, Python 3.11+ and port 8000 free. The launcher installs web dependencies as needed, builds the dashboard and opens http://127.0.0.1:8000. Use `--check` for prerequisites or `--no-open` to skip the browser. Stop with Ctrl+C.

Try `ceremic mug` in Compare, then import the sample with bad rows. The local [dashboard](web/src) keeps valid products in memory and reports rejected rows. Imports change the active catalog audit while the synthetic evaluation stays fixed. The [extractive assistant](src/cataloglift/assistant.py) checks citation IDs against retrieved products. This checks provenance alone.

![BM25 and hybrid rankings for a misspelled query](docs/images/search-compare.png)

[Recorded walkthrough](docs/media/walkthrough.mp4) | [Captions](docs/media/walkthrough.srt) | [Credits](docs/media/walkthrough-credits.md) | [Architecture](docs/architecture.md) | [Separate hosted app](site/README.md)

Keep the local demo on loopback. It has no tenant isolation or durable imports. Larger catalogs and concurrent serving remain untested. See [the retrieval protocol](docs/eval/union-protocol.md) for measurement details and [PROGRESS.md](PROGRESS.md) for verification.
