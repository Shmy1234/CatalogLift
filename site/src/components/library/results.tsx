import { draft, type Catalog, type Run } from "@/model";
export function Results({ run, sku }: { run: Run; sku?: string }) {
  const row =
    run.rows.find((r) => r.item.id === (sku || "sku-0001")) ?? run.rows[0];
  return (
    <>
      <h2>“{run.query}”</h2>
      <p>
        Select a product to inspect its rank. A dash means the method returned
        no match.
      </p>
      <div className="table">
        <table>
          <thead>
            <tr>
              <th>Product</th>
              <th>BM25</th>
              <th>Vector</th>
              <th>Hybrid</th>
            </tr>
          </thead>
          <tbody>
            {run.rows.map((r) => (
              <tr key={r.item.id} data-selected={r === row}>
                <td>
                  <a href={"?sku=" + r.item.id}>
                    {r.item.title} <small>{r.item.id}</small>
                  </a>
                </td>
                {[r.bm25, r.semantic, r.hybrid].map((m, i) => (
                  <td key={i}>{m.rank ?? "—"}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <section className="highlight">
        <h2>
          {row.item.title} · {row.item.id}
        </h2>
        <p>
          BM25 counts{" "}
          {row.terms
            .map((t) => "“" + t.term + "” × " + t.occurrences)
            .join(", ")}
          . Character overlap gives a cosine similarity of {row.semantic.cosine}
          . Reciprocal rank fusion combines both ranks with k ={" "}
          {row.hybrid.rrf_k}.
        </p>
        <a href={"/app/ask?run=" + run.id + "&sku=" + row.item.id}>
          Explain this rank
        </a>
      </section>
    </>
  );
}
export function Report({
  catalog,
  feature,
  run,
  query,
  sku,
}: {
  catalog: Catalog;
  feature: string;
  run: Run;
  query: string;
  sku?: string;
}) {
  const { items, report, evaluation } = catalog;
  const weak = new Set(report.short_descriptions.map((i) => i.id));
  if (feature === "quality-report")
    return (
      <>
        <h2>Catalog audit</h2>
        <p>
          {items.length} products · {weak.size} short descriptions ·{" "}
          {report.unfindable.length} misses across {report.probed} probes
        </p>
        <a href={"/app/enrichment-runs/" + run.id}>Review short descriptions</a>
        <details open>
          <summary>
            {report.duplicate_titles.length} duplicate title groups
          </summary>
          {report.duplicate_titles.map((group) => (
            <div className="entry" key={group[0].id}>
              {group[0].title}
              <a
                href={
                  "/app/catalog/" +
                  run.id +
                  "?q=" +
                  encodeURIComponent(group[0].title)
                }
              >
                {group.map((i) => i.id).join(", ")}
              </a>
            </div>
          ))}
        </details>
        <h2>Retrieval benchmark</h2>
        <p>
          Separate {evaluation.dataset}. Relevance labels come from generated
          attributes.
        </p>
        <div className="table">
          <table>
            <thead>
              <tr>
                <th>Method</th>
                <th>Family</th>
                <th>Queries</th>
                <th>nDCG@{evaluation.k}</th>
                <th>Recall@{evaluation.k}</th>
              </tr>
            </thead>
            <tbody>
              {evaluation.rows.map((r) => (
                <tr key={r.kind + r.mode}>
                  <td>{r.mode}</td>
                  <td>{r.kind}</td>
                  <td>{r.queries}</td>
                  <td>{r.ndcg}</td>
                  <td>{r.recall}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    );
  const enrich = feature === "enrichment-runs";
  const ranked = new Set(run.rows.map((r) => r.item.id));
  const list = items
    .filter(
      (i) =>
        (!enrich || weak.has(i.id)) &&
        (!sku || sku === i.id) &&
        [i.title, i.category, i.id].some((s) =>
          s.toLowerCase().includes(query.toLowerCase()),
        ),
    )
    .sort((a, b) => Number(ranked.has(b.id)) - Number(ranked.has(a.id)));
  return (
    <>
      <h2>{enrich ? "Listing drafts" : "Product index"}</h2>
      <p>
        {enrich
          ? "Short descriptions flagged by the engine. Drafts use only the recorded fields. "
          : ""}
        Matches for “{run.query}” appear first.
      </p>
      <form className="row">
        <input
          aria-label="Find products"
          name="q"
          placeholder="Product, category or SKU"
          defaultValue={query}
        />
        <button>Filter</button>
        <a href={"/app/" + feature + "/" + run.id}>Clear</a>
      </form>
      {!list.length && <p>No matches. Clear the filter to see all products.</p>}
      {list.map((i) => (
        <article className="listing" key={i.id}>
          <small>
            {i.id} / {i.category} · {i.stock} in stock · ${i.price.toFixed(2)}
          </small>
          <h3>{i.title}</h3>
          <p>{i.description}</p>
          {enrich && (
            <p>
              <b>Draft</b> · {draft(i)}
            </p>
          )}
          <a href={"/app/ask?run=" + run.id + "&sku=" + i.id + "&task=rewrite"}>
            Rewrite listing
          </a>
        </article>
      ))}
    </>
  );
}
