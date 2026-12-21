# Ranking judged Amazon shopping results on CPU

On 512 held-out US queries, CatalogLift's character hybrid improved mean nDCG@10 over BM25 by 0.0146. It lost on 209 queries. The cross-encoder had the highest sample mean and took about 15 times as long as hybrid at the median. The embedding model's advantage over hybrid was uncertain.

## Measured results

| Method | Mean nDCG@10 | Median ms | p95 ms | Setup s | Peak MiB |
| --- | ---: | ---: | ---: | ---: | ---: |
| CatalogLift BM25 | 0.6955 | 9.66 | 27.61 | <0.001 | 40.8 |
| CatalogLift hybrid | 0.7101 | 9.49 | 26.58 | <0.001 | 40.8 |
| MiniLM embeddings | 0.7180 | 139.62 | 449.44 | 2.429 | 372.9 |
| MiniLM cross-encoder | 0.7234 | 139.59 | 489.26 | 0.721 | 412.8 |

All 512 queries had at least one Exact judgment. The predeclared Exact subset therefore has identical scores and comparisons. Zero pools had zero ideal gain.

| First minus second | Mean difference | Paired 95% interval | Wins | Losses | Ties |
| --- | ---: | ---: | ---: | ---: | ---: |
| Hybrid minus BM25 | +0.0146 | [0.0058, 0.0234] | 237 | 209 | 66 |
| Embeddings minus BM25 | +0.0225 | [0.0064, 0.0388] | 259 | 233 | 20 |
| Cross-encoder minus BM25 | +0.0279 | [0.0147, 0.0413] | 270 | 213 | 29 |
| Embeddings minus hybrid | +0.0079 | [-0.0068, 0.0231] | 245 | 247 | 20 |
| Cross-encoder minus hybrid | +0.0134 | [0.0003, 0.0264] | 263 | 227 | 22 |

These are query bootstrap intervals without multiple-comparison correction. The lower bound for cross-encoder versus hybrid is close to zero. Shared products may correlate outcomes.

## What was measured

The [protocol](esci-protocol.md) was committed at f658e72 before scoring. Of 8,956 US Task 1 test queries, none matched a normalized US Task 1 train query. Hash sampling set aside 8,444. All 10,408 judged pairs joined successfully across 512 pools of 8 to 85 products (median 16). Of 10,293 distinct products, 2,729 also occurred in Task 1 US train. No fitting or tuning used ESCI. Prior exposure through pretrained model corpora is unknown.

Every method received the same query and titles, with judgments held separately until evaluation. BM25 statistics are local to each pool. The app repeats the title internally and both modes build its hashed vectors. Products omitted by the app follow returned hits in ID order. Neural models encode the original title once and may truncate. The cross-encoder reranks the entire pool. Amazon's published aggregate uses a different evaluation population and scoring setup, so no leaderboard comparison is made.

Windows, AMD Ryzen 7 5825U, ONNX Runtime CPU, four intra-op threads. Each fresh process loaded the pools, initialized its ranker and warmed up once on synthetic input. Setup measures ranker initialization including neural imports and model load. Per-pool wall time includes rebuilding the index or computing all embeddings from scratch. Process peak working set includes imports, hash checks, pools, model and ranking, measured before output serialization. Separate data preparation, downloads and reporting are excluded. One sequential pass on a shared laptop leaves timing sensitive to background load and file caching. Small differences between app timings are inconclusive. Cached index latency, repeated-run variance, energy and production throughput remain unmeasured.

Judged candidates make this a ranking comparison. It cannot establish whole-catalog recall, generalization to other locales, typo robustness, cold-start lift or shopper outcomes.

## Data, licenses and reproduction

The [Amazon project README](https://github.com/amazon-science/esci-data/blob/7916cdf6ab75a462e77f20ab40428a10923998d5/README.md#license) declares Apache-2.0 and includes the [license](https://github.com/amazon-science/esci-data/blob/7916cdf6ab75a462e77f20ab40428a10923998d5/LICENSE). The Parquet hashes match its Git LFS pointers. Both model cards declare Apache-2.0 ([embedding](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/blob/1110a243fdf4706b3f48f1d95db1a4f5529b4d41/README.md), [cross-encoder](https://huggingface.co/cross-encoder/ms-marco-MiniLM-L-6-v2/blob/233902d25c440f23af6f7d6e94d2946bac0bee0a/README.md)). The [asset manifest](../../benchmark/assets.json) pins immutable revisions and SHA-256 digests for both tables, tokenizers and FP32 ONNX graphs. Only local tokenizer JSON and ONNX files are loaded. No repository code, pickle weights or remote inference. No data or model redistribution.

Run from the repository root in PowerShell on Windows with Python 3.11.9, dev dependencies in .venv and about 2 GB free. The optional packages install under ignored artifacts. The preparation and ranking commands check all six hashes before use. After download the experiment runs offline.

```powershell
$dir = "artifacts/esci"
New-Item -ItemType Directory -Force $dir | Out-Null
$python = ".venv/Scripts/python.exe"
& $python -m pip install --only-binary=:all: --target "$dir/lib" -r benchmark/requirements.txt
if ($LASTEXITCODE) { throw "Installation failed" }
$assets = Get-Content benchmark/assets.json -Raw | ConvertFrom-Json
foreach ($asset in $assets.PSObject.Properties) {
    $file = Join-Path $dir $asset.Name
    curl.exe -fLsS --retry 2 $asset.Value[0] -o $file
    if ($LASTEXITCODE -or (Get-FileHash $file).Hash -ne $asset.Value[1]) { throw $file }
}
$env:PYTHONPATH = "$dir/lib;src;."
& $python -m pytest -q tests/test_esci.py benchmark/test_prepare.py
if ($LASTEXITCODE) { throw "Test failure" }
& $python benchmark/prepare.py
if ($LASTEXITCODE) { throw "Preparation failed" }
foreach ($method in "bm25","hybrid","dense","cross") {
    & $python benchmark/rank.py $method
    if ($LASTEXITCODE) { throw $method }
}
& $python benchmark/report.py
Remove-Item Env:PYTHONPATH
```

The ordered ID list (Python json.dumps, UTF-8) hashes to `13f6232f92b7509f79a8ec64d16696101579dd43c43890da75e822a0c7b3d18e`. Compare the score columns of `artifacts/esci/observations.csv` to the [saved rows](esci.csv) in sample order. Each row gives pool size, whether any E was present, then each method's nDCG and milliseconds. No IDs, texts, product-level judgments or predictions are published. Small floating-point differences can affect close rankings. Expect timing and memory to vary.
