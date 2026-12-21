# Searching 10,293 products on CPU

BM25 had the lowest warm median and retrieved a larger share of judged Exact matches than the character hybrid. Cached MiniLM had the highest sample mean and took 111 seconds to build. The [protocol](union-protocol.md) was frozen at 2bb87d2 before scoring. No settings changed in response to the results.

| Method | Macro judged Exact recall@10 | Judged / returned | Exact | Other judged | Unknown | Vacant |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| BM25 | 0.5025 | 70.39% | 1874 | 1623 | 1471 | 152 |
| Hybrid | 0.4824 | 64.72% | 1800 | 1507 | 1803 | 10 |
| MiniLM | 0.5152 | 69.51% | 1902 | 1657 | 1561 | 0 |

For each of the same 512 held-out US queries, divide Exact hits by all known Exact judgments for that query, then average equally across queries. All had Exact matches (4,430 total). Only 10,408 query-product pairs have labels across this union. An unjudged result could be relevant. Other judged hits include substitutes, complements and irrelevant products. Vacancies count toward neither returned hits nor coverage. The sample is constructed from judged pools and misses most of the catalog. This cannot establish true precision, population recall or shopper benefit. Candidate reranking nDCG answers a different question.

Against BM25, hybrid won on 100 queries, lost on 135 and tied on 277. MiniLM won on 168, lost on 157 and tied on 187. At sample 175 hybrid missed every known Exact match where BM25 found all. MiniLM did the same at sample 79. These comparisons are descriptive, with no significance claim.

## Measured CPU costs

| Method | Build s | Payload MiB | Before MiB | Built MiB | Peak MiB | Median ms | p95 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| BM25 | 1.5694 | 5.51 | 39.76 | 64.75 | 77.12 | 0.472 | 9.496 |
| Hybrid | 8.5153 | 26.39 | 39.38 | 127.92 | 141.12 | 97.453 | 169.997 |
| MiniLM | 111.0507 | 15.22 | 40.03 | 291.02 | 306.09 | 9.940 | 14.794 |

Windows, Ryzen 7 5825U, one sequential client, four ONNX intra-op threads, OpenBLAS limited to one and tokenizer parallelism off. One fresh process per method. Build includes item construction or model imports, load and title encoding after sample loading. Payload measures compact ASCII JSON postings with IDs or FP32 matrix bytes plus JSON IDs, excluding model weights. Working sets include the whole process and inputs. Peak ends before validation and serialization. The hybrid accumulates and sorts scores across many overlapping feature postings.

Each method had one synthetic warmup and three ordered passes (1,536 timings including query processing, excluding CSV polling). Median and nearest-rank p95 pool all passes. Rankings repeated exactly. All first five top tens per method matched exhaustive checks using the existing app scan for sparse methods and float64 sums with Python sorting for MiniLM. Checks share the app scoring primitives or cached embeddings and do not independently validate model inference. Concurrent background tasks on a shared laptop, OS caching and one build per method limit timing comparisons. No throughput or production latency claim.

## Search a changing local CSV

Run `.venv/Scripts/python -m cataloglift search-stream fixtures/demo-catalog.csv --mode hybrid` from the root. Type one query per line. Each response is a JSON array of up to ten IDs or an error object. Use `--mode lexical` for BM25 alone. A blank query or a missing, empty or rejected catalog fails that request. Correct the input and send another line. The CLI compares every byte before each query, reuses postings while unchanged and rebuilds on edits. Replace files atomically to avoid reading partial writes. Reading the file costs O(file size) per request and the process keeps a byte snapshot. There is no disk cache, price filtering or dense model in this command.

## Reproduction

Follow the [ESCI setup and licensing instructions](esci.md#data-licenses-and-reproduction) through preparation only. Keep the same six verified files, pinned optional packages and Python 3.11.9 on Windows. From the root in PowerShell run

```powershell
$env:PYTHONPATH = "artifacts/esci/lib;src;."
$env:OPENBLAS_NUM_THREADS = "1"
$env:TOKENIZERS_PARALLELISM = "false"
$python = ".venv/Scripts/python.exe"
& $python -m pytest -q tests/test_postings.py
if ($LASTEXITCODE) { throw "Test failure" }
foreach ($method in "dense","bm25","hybrid") {
    & $python benchmark/union_run.py $method
    if ($LASTEXITCODE) { throw $method }
}
& $python benchmark/union_report.py
```

The runner verifies the sample digest and title consistency. Only reporting loads judgments and checks their canonical digest. Compare the first seven columns of `artifacts/esci/union.csv` with the [saved observations](union.csv). Each row gives method, one-based sample, available Exact, retrieved Exact, retrieved S/C/I, unjudged, vacant and three elapsed times in milliseconds. Raw rankings and all external assets remain local.

The [previous study](esci.md) supplies the sample and encoder. The app uses [BM25](https://doi.org/10.1561/1500000019) and [reciprocal rank fusion](https://doi.org/10.1145/1571941.1572114). The new postings cache term contributions and nonzero signed trigram coordinates. The optional dense comparator stores normalized document embeddings and encodes only the query at search time.
