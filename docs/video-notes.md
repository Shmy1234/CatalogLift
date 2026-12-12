# Video walkthrough notes

## Demo command

Run from the repository root (requires Node.js 22+, Python 3.11+, and free port 8000):

```sh
node demo.mjs
```

`node demo.mjs` builds `web/dist`, generates a 200-item synthetic catalog at `artifacts/demo/catalog.csv` (seed `1234`), writes a fresh benchmark to `artifacts/demo/evaluation.json`, starts the Python HTTP server on `http://127.0.0.1:8000`, and opens the browser. Use `node demo.mjs --no-open` to keep the browser closed until recording starts. Press Ctrl+C to stop.

## Click path (1440 px)

1. **Search compare and rank replay (`Search`)**:
   - Click the `ceremic mug` example chip, then switch **Retrieval mode** to `compare`.
   - Select **Ceramic mug** (`sku-0001`, rank 04 in `Lexical / BM25`) to highlight the ribbon linking it to rank 02 in `Hybrid / BM25 + vectors` (`Up 2 in hybrid`).
   - Open **Replay a rank change** and click **Play** (or **Step**) to follow `sku-0001` from lexical rank 4 on `ceremic mug` to hybrid rank 2, then rank 2 in both methods on exact `ceramic mug`.
   - Toggle **In stock only** in the left rail to show hard filters constraining both lanes identically, then click **Clear**.
2. **CSV import and line-numbered validation (`Import`)**:
   - Open **Import** from the top navigation and click **Try sample with bad rows**.
   - Show the guessed column mapping (`sku` to `id`, `name` to `title`, `cost` to `price`, `details` to `description`, `qty` to `stock`, `department` to `category`), then click **Import and index**.
   - Show the `3 items indexed` and `5 rows rejected` badges plus the rejection table (lines 4 to 8: missing title, non-numeric price, duplicate id, negative price, non-integer stock).
   - Click **Restore demo catalog** to return the server to the 200-item synthetic catalog.
3. **Grounded answer and refusal (`Ask`)**:
   - Open **Ask**, click `ceramic mug`, and click **Ask the catalog**.
   - Point out the `Grounded in retrieved product fields` badge, the `deterministic` extractive label, and click a citation chip (`sku-0197`, `sku-0001`, `sku-0105`) to jump focus to the cited product fields.
   - Enter `0` in **Max price (USD)** and click **Ask the catalog** again to show the `Refused: no supported answer` state with no citations.
4. **Retrieval evaluation and weak-spot audit (`Quality`)**:
   - Open **Quality** and walk through the `Retrieval quality` charts and table (`measured`, 400-item synthetic catalog, seed 1234), contrasting `Exact: adjective + noun` against `Typos in both words`.
   - Scroll to **Weak-spot report** (`simulated`, active 200-item catalog) showing short descriptions, duplicate title groups, and self-description retrieval probes.

## Numbers to say on camera

| Number | Provenance label | Source |
| --- | --- | --- |
| Typos in both words (64 generated queries): BM25 nDCG@10 `0.0422` (Recall@10 `0.0625`) vs Hybrid nDCG@10 `0.8216` (Recall@10 `0.6875`) | Measured on synthetic data (400 items, seed 1234, k=10) | `python -m cataloglift eval --json artifacts/demo/evaluation.json` and [docs/eval/results.json](eval/results.json) |
| Exact adjective + noun (64 generated queries): BM25 nDCG@10 `0.9177` (Recall@10 `0.8109`) vs Hybrid nDCG@10 `0.8827` (Recall@10 `0.7375`) | Measured on synthetic data (400 items, seed 1234, k=10) | `python -m cataloglift eval --json artifacts/demo/evaluation.json` and [docs/eval/results.json](eval/results.json) |
| `sku-0001` (`Ceramic mug`) rank shift: lexical rank `4` to hybrid rank `2` on `ceremic mug`, and rank `2` in both methods on `ceramic mug` | Recorded result on a synthetic catalog (200 items, seed 1234, top 8, no filters) | `python scripts/record_rank_replay.py` and [web/src/rank-replay.json](../web/src/rank-replay.json) |
| Active demo catalog weak-spot audit: `18` short or missing descriptions, `50` duplicate title groups, `0` items missed by their own description probe (`50` probed) | Simulated cold-start audit (200 items, seed 1234) | `GET /api/report` and `python -m cataloglift report artifacts/demo/catalog.csv` |

Mention the caveat alongside the evaluation numbers: relevance labels come from the synthetic generator's attributes, so these scores check retrieval mechanics and the exact-vs-typo tradeoff rather than real shopper conversion.

## Design idea to highlight

**Compare ranks with ribbons instead of raw scores, and keep answers fail-closed.** BM25 scores and reciprocal-rank fusion scores sit on incompatible scales, so compare mode hides raw scores and connects identical SKUs across lanes with ribbons and an explicit rank delta (`Up 2 in hybrid`), backed by a small recorded replay of one SKU. The same grounding discipline carries into **Ask**: every citation ID must come from the retrieved items that passed the active hard filters, or the assistant refuses instead of inventing product facts.
