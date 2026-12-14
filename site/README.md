# CatalogLift site

Search engineers and catalog editors enter through **Try the demo**, compare a typo with the exact query and return to review weak listings. The dashboard opens the most recently saved comparison. Inspect a product, ask for an explanation or draft, then save the query to a personal folder. The shared demo stays read-only.

![Homepage with the product scene, measured metric cards and the typo replay](docs/screenshots/home.png)

![Dashboard with labelled benchmark cards and recent runs](docs/screenshots/dashboard.png)

## Look and motion

The homepage replays the measured "ceremic mug" run. It types the query and re-sorts the top five between BM25 and hybrid ranks. Metric cards count up to the measured typo nDCG@10 and recall@10 and draw hybrid vs BM25 bars. They name the benchmark they come from: a synthetic catalog of 400 items, seed 1234, separate from the 200-product demo catalog. Sections reveal with CSS scroll-driven animations, and pages cross-fade with view transitions. Surfaces use a grain texture, layered gradients and a glass app header. With prefers-reduced-motion set, everything is shown at once and nothing animates.

## Local setup

Use Node 22.18+ and PostgreSQL. Create cataloglift_dev and copy .env.example to .env. Set DATABASE_URL and a random BETTER_AUTH_SECRET. For the production test suite set BETTER_AUTH_URL to http://localhost:3148. Use a disposable local database. The tests exercise real account creation and reset guest usage. Chrome must be installed.

Run npm ci, npm run seed and npm run dev. Match BETTER_AUTH_URL to your chosen port. The seed applies the SQL migration and imports all JSON under data/runs. The local driver uses postgres and hosted queries use Neon HTTP. Use a direct database URL for the migration job.

From the repository root with src on PYTHONPATH, run python site/scripts/grid.py to regenerate the query grid. Each file contains the union of the first eight results per method with full-catalog rank explanations. The quality benchmark comes from the separate saved evaluation. Enrichment drafts use flagged descriptions and product fields. No engine changes or uploads are needed.

## Verification and hosting

Run npm run lint, npm run typecheck, npm test, npm run build and npm run e2e. The browser checks write the scenario images, theme screenshots and a local .lh.json. Production builds should use the committed scenario images.

Configure OAuth credentials in pairs. Set both Turnstile keys to enable challenges. The copilot returns a local preview when OPENAI_API_KEY is absent. OPENAI_MODEL overrides the default. The daily counter resets at midnight UTC. Set ADMIN_USER_ID for the settings audit, CRON_SECRET for the authenticated nightly reset and BETTER_AUTH_URL to the deployment origin. RESEND_API_KEY is reserved for future transactional mail. The deployment workflow imports the grid when the environment database and auth secrets are configured. Never point a preview at production.
