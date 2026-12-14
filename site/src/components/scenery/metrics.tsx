import { Count } from "../motion";
type Row = {
  mode: string;
  kind: string;
  queries: number;
  ndcg: number;
  recall: number;
};
export function Metrics({
  rows,
  dataset,
  products,
}: {
  rows: Row[];
  dataset: string;
  products?: number;
}) {
  const typo = (mode: string) =>
    rows.find((r) => r.mode === mode && r.kind === "typo")!;
  const hybrid = typo("hybrid"),
    bm25 = typo("lexical");
  const pair = (label: string, key: "ndcg" | "recall") => (
    <article className="metric" data-reveal key={key}>
      <small>{label}</small>
      <strong>
        <Count value={hybrid[key]} />
      </strong>
      <span>hybrid vs {bm25[key]} BM25</span>
      <div className="bars" aria-hidden>
        <i style={{ "--w": hybrid[key] } as React.CSSProperties} />
        <i style={{ "--w": bm25[key] } as React.CSSProperties} />
      </div>
    </article>
  );
  return (
    <section className="metrics" aria-label="Measured results">
      {pair("Typo nDCG@10", "ndcg")}
      {pair("Typo recall@10", "recall")}
      <article className="metric" data-reveal>
        <small>Typo queries</small>
        <strong>
          <Count value={hybrid.queries} />
        </strong>
        <span>Benchmark: {dataset}</span>
      </article>
      {products !== undefined && (
        <article className="metric" data-reveal>
          <small>Demo catalog</small>
          <strong>
            <Count value={products} />
          </strong>
          <span>Simulated products in this workspace</span>
        </article>
      )}
    </section>
  );
}
