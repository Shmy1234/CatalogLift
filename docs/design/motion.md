# Rank replay choreography

The scene tracks ceramic mug `sku-0001` through one typo and its exact spelling. Open **Replay a rank change** in compare mode, then choose **Play** or **Step**. The disclosure starts closed and the initial frame is static. Typing, filtering and selecting ranking rows leave the scene idle.

| Beat | Query and method | Static frame | Source |
| --- | --- | --- | --- |
| Context | `ceremic mug`, lexical BM25 | Rank 4 | Recorded result on a synthetic catalog |
| Transformation | Same typo, hybrid BM25 plus hashed character n-grams | Rank 2 | Recorded result on a synthetic catalog |
| Resolution | `ceramic mug`, both methods | Rank 2 in both | Recorded result on a synthetic catalog |

The rank scale shows the first eight positions. The scene uses 200 generated products, seed 1234, with no filters. The recorded SKU stays constant even though other products share its title. Live filters and user uploads apply to the search lanes. The fixed replay uses the default demo seed and illustrates how one SKU moves. The 400-item evaluation measures a separate set of generated queries.

From the repo root, run `python scripts/record_rank_replay.py` with the package installed or with `PYTHONPATH=src` to reproduce [rank-replay.json](../../web/src/rank-replay.json). The recorder calls the dashboard's search handler and reads the product's position in each response. The marker's position interpolates between recorded ranks during playback.

| Cue | Behavior |
| --- | --- |
| Play | Hold each recorded state for 1,800 ms before the next beat. The marker moves on the rank axis over 520 ms with a cubic ease-out. The final frame holds until further input. |
| Pause and step | Pause holds the current recorded frame. Step stops playback and advances one static frame. Play at the end restarts from the first frame. |
| Reset and exit | Reset returns to the first frame instantly. Closing, leaving the search view, scrolling the replay out of view or hiding the tab stops playback. Returning requires pressing Play. |
| Accessibility | A native disclosure and named buttons support keyboard, pointer and touch. Each beat shows the query, method, SKU and exact rank in text with a polite live update. Reduced motion gives each beat as a static frame through Step and Reset. |
| Rendering | CSS transforms move one marker. One pending timer advances the scene and is cleaned up on interruption or unmount. |

Rearranging live results would move product controls while someone is choosing a row. The rank marker keeps the result lanes available. A graphics engine and sound would add no information to these three frames.
