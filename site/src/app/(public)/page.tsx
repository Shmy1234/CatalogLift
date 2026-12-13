import { Scene } from "@/components/scenery";
import { products } from "@/components/scenery/products";
import { Demo } from "@/components/ui/controls";
import { Cases } from "@/components/scenery/cases";
import catalog from "../../../data/runs/catalog.json";
import mug from "../../../data/runs/mug.json";
const typo = (mode: string) =>
  catalog.evaluation.rows.find((r) => r.mode === mode && r.kind === "typo")!;
const row = mug.rows.find((r) => r.item.id === "sku-0001")!;
export default function Home() {
  return (
    <>
      <section className="hero">
        <div>
          <p className="tag">Search before the first click</p>
          <h1>
            See what a typo
            <br />
            does to a shelf.
          </h1>
          <p>
            Compare how search methods rank the same products. Find thin
            descriptions and draft better listings in a simulated catalog.
          </p>
          <p>
            <b>
              Typo queries: nDCG@10 {typo("hybrid").ndcg} with hybrid search
              against {typo("lexical").ndcg} with BM25
            </b>{" "}
            across {typo("hybrid").queries} queries and {catalog.items.length}{" "}
            products.
          </p>
          <Demo />
        </div>
        <Scene items={products} />
      </section>
      <Cases
        outcomes={[
          "For “" +
            mug.query +
            "”, " +
            row.item.id +
            " moves from rank " +
            row.bm25.rank +
            " with BM25 to " +
            row.hybrid.rank +
            " with hybrid search.",
          catalog.report.short_descriptions.length +
            " of " +
            catalog.items.length +
            " listings have short or missing descriptions.",
          catalog.report.duplicate_titles.length +
            " groups of products share a title.",
        ]}
      />
    </>
  );
}
