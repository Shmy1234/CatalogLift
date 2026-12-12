import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { explainUrl } from "./api";
import { ExplainPanel } from "./ExplainPanel";
import type { ExplainResponse, Filters } from "./types";
import { useRemote } from "./useRemote";

vi.mock("./useRemote");
const remote = vi.mocked(useRemote);
const filters: Filters = { maxPrice: 20, inStock: true, category: "kitchen" };

const explanation: ExplainResponse = {
  item: {
    id: "sku-0001",
    title: "Ceramic mug",
    description: "",
    price: 14,
    stock: 3,
    category: "kitchen",
  },
  terms: [
    { term: "ceremic", occurrences: 0, contribution: 0 },
    { term: "mug", occurrences: 2, contribution: 1.234567 },
  ],
  bm25: { score: 1.234567, rank: 4 },
  semantic: { cosine: 0.61, rank: 1 },
  hybrid: { score: 0.032, rank: 2, rrf_k: 60 },
};

beforeEach(() => {
  remote.mockReset();
});

describe("explain panel", () => {
  it("builds the explain url with the query, item and filters", () => {
    const url = new URL(explainUrl("ceremic mug", "sku-0001", filters), "http://x");
    expect(url.pathname).toBe("/api/explain");
    expect(url.searchParams.get("q")).toBe("ceremic mug");
    expect(url.searchParams.get("id")).toBe("sku-0001");
    expect(url.searchParams.get("max_price")).toBe("20");
    expect(url.searchParams.get("in_stock")).toBe("1");
  });

  it("shows term contributions, ranks and the fusion formula", () => {
    remote.mockReturnValue({ status: "ready", data: explanation });
    const html = renderToStaticMarkup(
      <ExplainPanel query="ceremic mug" id="sku-0001" filters={filters} />,
    );
    expect(html).toContain("Why this rank");
    expect(html).toContain("ceremic");
    expect(html).toContain("not in product text");
    expect(html).toContain("1.2346");
    expect(html).toContain("BM25 rank 4");
    expect(html).toContain("Semantic rank 1");
    expect(html).toContain("1/(60 + 4) + 1/(60 + 1)");
    expect(html).toContain("Hybrid rank 2");
  });

  it("reports an unranked method and errors", () => {
    remote.mockReturnValue({
      status: "ready",
      data: { ...explanation, bm25: { score: 0, rank: null } },
    });
    const html = renderToStaticMarkup(<ExplainPanel query="x" id="sku-0001" filters={filters} />);
    expect(html).toContain("No BM25 match");
    expect(html).toContain("1/(60 + 1)");
    remote.mockReturnValue({ status: "error", message: "unknown item" });
    expect(renderToStaticMarkup(<ExplainPanel query="x" id="y" filters={filters} />)).toContain(
      "unknown item",
    );
  });
});
