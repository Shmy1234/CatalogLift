import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ProductCard } from "./ProductCard";
import type { Filters, Hit } from "./types";

vi.mock("./useRemote", () => ({ useRemote: () => ({ status: "loading" }) }));
const filters: Filters = { maxPrice: null, inStock: false, category: null };
const hit: Hit = {
  item: {
    id: "sku-0001",
    title: "Ceramic mug",
    description: "Mug",
    price: 6,
    stock: 0,
    category: "kitchen",
  },
  score: 0.03,
};

describe("product card", () => {
  it("offers a collapsed rank explanation when a query is present", () => {
    const html = renderToStaticMarkup(
      <ProductCard hit={hit} showScore explain={{ query: "ceremic mug", filters }} />,
    );
    expect(html).toContain("<details");
    expect(html).toContain("Why this rank");
    expect(html).not.toContain("Explaining rank");
  });

  it("omits the explanation when browsing without a query", () => {
    const html = renderToStaticMarkup(<ProductCard hit={hit} showScore={false} />);
    expect(html).not.toContain("Why this rank");
  });
});
it("skips rank explanations for whitespace", () => {
  const html = renderToStaticMarkup(
    <ProductCard hit={hit} showScore={false} explain={{ query: "  ", filters }} />,
  );
  expect(html).not.toContain("Why this rank");
});
