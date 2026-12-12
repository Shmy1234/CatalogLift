import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RankingComparison, describeShift } from "./RankingComparison";
import type { Facets, Filters, Item, SearchResponse } from "./types";
import { useRemote } from "./useRemote";

vi.mock("./useRemote");
const remote = vi.mocked(useRemote);
const facets: Facets = { categories: [], price: { min: 10, max: 30 }, in_stock: 2 };
const filters: Filters = { maxPrice: null, inStock: false, category: null };

function item(id: string, title: string): Item {
  return { id, title, description: "Item", price: 14, stock: 3, category: "kitchen" };
}

function response(mode: "lexical" | "semantic" | "hybrid", items: readonly Item[]): SearchResponse {
  return {
    query: "ceramic mug",
    mode,
    total: items.length,
    hits: items.map((entry, index) => ({ item: entry, score: 1 / (index + 1) })),
    facets,
  };
}

beforeEach(() => {
  remote.mockReset();
});

describe("ranking comparison", () => {
  it("connects shared products with ribbons and exposes mobile lane toggles", () => {
    const mug = item("sku-0001", "Ceramic mug");
    const bowl = item("sku-0002", "Ceramic bowl");
    remote.mockReturnValue({
      status: "ready",
      data: {
        lexical: response("lexical", [bowl, mug]),
        semantic: response("semantic", [mug, bowl]),
        hybrid: response("hybrid", [mug, bowl]),
      },
    });
    const html = renderToStaticMarkup(<RankingComparison query="ceramic mug" filters={filters} />);
    expect(html).toContain('class="rank-ribbons ribbon-left"');
    expect(html).toContain('class="rank-ribbons ribbon-right"');
    expect(html).toContain('aria-label="Semantic / hashed n-grams"');
    expect(html).toContain('role="group" aria-label="Comparison lane"');
    expect(html).toContain("Select a product to compare its rank across all three methods.");
  });

  it("describes rank movement accurately across lanes", () => {
    const mug = item("sku-0001", "Ceramic mug");
    const bowl = item("sku-0002", "Ceramic bowl");
    const kettle = item("sku-0003", "Steel kettle");
    const left = response("lexical", [bowl, mug]);
    const right = response("hybrid", [mug, bowl, kettle]);
    expect(describeShift(left, right, "sku-0001")).toBe("Up 1 in hybrid");
    expect(describeShift(left, right, "sku-0002")).toBe("Down 1 in hybrid");
    expect(describeShift(left, right, "sku-0003")).toBe("Shown in hybrid only");
    expect(describeShift(right, left, "sku-0003")).toBe("Shown in lexical only");
    expect(describeShift(left, left, "sku-0001")).toBe("Same rank");
  });
});

it("shows the shared no-match state when every method returns nothing", () => {
  const empty = response("lexical", []);
  remote.mockReturnValue({
    status: "ready",
    data: { lexical: empty, semantic: empty, hybrid: empty },
  });
  const html = renderToStaticMarkup(
    <RankingComparison query="zzz" filters={filters} noMatch={<p>Nothing here</p>} />,
  );
  expect(html).toContain("Nothing here");
  expect(html).not.toContain('class="lanes"');
});
