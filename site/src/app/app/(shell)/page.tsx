import { requireUser } from "@/server/auth";
import { library, dataset } from "@/server/runs";
export default async function Page() {
  const user = await requireUser(),
    entries = (await library(user.id)).filter((e) => e.run);
  const { grid, catalog } = await dataset();
  const typo = (mode: string) =>
    catalog.evaluation.rows.find((r) => r.mode === mode && r.kind === "typo")!;
  const run = grid.find((r) => r.id === entries[0]?.run) ?? grid[0];
  return (
    <>
      <h1>Dashboard</h1>
      <p>
        {entries.length} saved runs ·{" "}
        {entries.length
          ? "Last activity " + entries[0].updatedAt.toUTCString()
          : "Start with a search"}
      </p>
      <div className="row tools" aria-label="Measured results">
        <span>
          Typo nDCG@10 {typo("hybrid").ndcg} hybrid vs {typo("lexical").ndcg}{" "}
          BM25
        </span>
        <span>
          Typo recall@10 {typo("hybrid").recall} vs {typo("lexical").recall}
        </span>
        <span>
          {catalog.items.length} products · {typo("hybrid").queries} typo
          queries
        </span>
      </div>
      <section className="highlight">
        <h2>Compare “{run.query}”</h2>
        <p>
          {run.rows[0].item.title} ranks first in hybrid search. Check its
          keyword and vector ranks.
        </p>
        <a className="primary" href={"/app/search/" + run.id}>
          Compare rankings
        </a>
      </section>
      <h2>Recent runs</h2>
      {entries.slice(0, 6).map((e) => (
        <a className="entry" key={e.id} href={"/app/search/" + e.run}>
          {e.name}
          <small>{e.updatedAt.toLocaleDateString("en-CA")}</small>
        </a>
      ))}
      <a href="/app/library">Open library</a>
    </>
  );
}
