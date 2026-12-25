# Home cold loads, issue #20

The [hosted run](https://github.com/Shmy1234/CatalogLift/actions/runs/50928459254/job/157214455895) scored 0.86 with LCP 0.8 s and CLS 0. Its log lacks a task breakdown. Local cold loads exposed a variable main-thread cost. The two local misses had 462 and 496 ms total blocking time, including document tasks lasting 363 and 381 ms and framework tasks lasting 270 and 271 ms. Style and layout took 862 and 833 ms. Neither miss showed slow LCP. The exact hosted cause remains unconfirmed.

The demo buttons were the only consumers of Motion. The first baseline audit attributed 25,418 unused bytes to their 38,520-byte chunk. Native buttons reuse the existing hover, press and reduced-motion rules with a CSS approximation of the 180 ms spring. A Chrome check of both buttons measured a 2 px lift and 0.97 press scale, with neither transform under reduced motion. The form action and pending state remain intact.

## Measurements

From site, use the local setup in the [README](../README.md) and run npm ci, npm run seed and npm run build. Run npm run e2e -- performance.spec.ts separately for each cold load and retain .lh.json between runs. These are Windows measurements with Node 26, PostgreSQL 18, Chrome 159 and Lighthouse 13.8.0. Timings are rounded milliseconds. FCP and LCP matched within each run. Accessibility was 1 and displayed CLS was 0.001 throughout.

| Build | Score | FCP/LCP | Speed Index | Blocking | Main thread | Style/layout | Script evaluation |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 59a9e26 | .95 | 862 | 862 | 249 | 1725 | 674 | 550 |
| 59a9e26 | .97 | 840 | 1036 | 208 | 1440 | 592 | 445 |
| 59a9e26 | .98 | 858 | 858 | 160 | 1621 | 663 | 506 |
| CSS | .88 | 763 | 1040 | 462 | 2328 | 862 | 538 |
| CSS | .87 | 766 | 949 | 496 | 2109 | 833 | 499 |
| CSS | .96 | 881 | 881 | 240 | 1686 | 685 | 456 |
| CSS rebuild | .97 | 844 | 1076 | 199 | 1522 | 597 | 404 |
| CSS rebuild | .99 | 842 | 1027 | 118 | 1456 | 603 | 422 |
| CSS rebuild | .99 | 849 | 1031 | 123 | 1434 | 605 | 411 |
| CSS rebuild | .99 | 831 | 1028 | 119 | 1427 | 588 | 411 |

Script transfer fell from 186,978 to 149,539 bytes on every run. Total transfer fell from 366,096 to 328,538-328,540 bytes. Median script evaluation fell from 506 to 422 ms and blocking from 208 to 199 ms. Median Speed Index rose from 862 to 1,028 ms. Median performance stayed at 0.97. These small sequential samples cannot establish a score improvement or rule out further misses.

Between CSS builds a separate font preload experiment scored 0.93, 0.96 and 0.98. The generated HTML lacked font preloads and all three requests still started together, so the change was discarded.

## Hosted gate

Eighteen hosted audits between 13 and 22 December scored from 0.71 to 1.00, and eight missed 0.90. Accessibility stayed at 1. Commits 2844a10, 22e3471 and 8445d78 hold an identical site tree and scored 0.99, 0.90 and 0.87, all with LCP at 0.8 s and CLS at 0. The page did not change, so the runner did. Shared CPU load is the likely cause, but these logs hold no task breakdown to confirm it.

Extra load can only slow a run. The gate now takes the best of up to five fresh audits, stopping at the first performance score of at least 0.90. Accessibility must reach 0.90 on every run. Five misses fail. A page that usually misses can still pass on one good run, so read the logged scores as well as the result. .lh.json holds the last run.
