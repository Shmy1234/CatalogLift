import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SearchView } from "./SearchView";
import type { Facets, SearchResponse } from "./types";
import { useRemote } from "./useRemote";

vi.mock("./useRemote");
const remote = vi.mocked(useRemote);
const facets: Facets = {
  categories: [{ name: "Kitchen", count: 1 }],
  price: { min: 12, max: 12 },
  in_stock: 1,
};
const lexical: SearchResponse = {
  query: "ceremic mug",
  mode: "lexical",
  total: 0,
  hits: [],
  facets,
};
const hybrid: SearchResponse = {
  ...lexical,
  mode: "hybrid",
  total: 1,
  hits: [
    {
      score: 0.02,
      item: {
        id: "mug",
        title: "Ceramic Mug",
        description: "Glazed stoneware",
        price: 12,
        stock: 2,
        category: "Kitchen",
      },
    },
  ],
};

const rankings = { lexical, semantic: hybrid, hybrid };

function renderSearch(query = "") {
  return renderToStaticMarkup(<SearchView params={new URLSearchParams(query)} />);
}

beforeEach(() => {
  remote.mockReset();
  remote.mockReturnValue({ status: "loading" });
});

describe("search and facets", () => {
  it("renders labelled filter groups and restores hard filters from the route", () => {
    remote.mockReturnValue({ status: "ready", data: hybrid });
    const html = renderSearch("category=Kitchen&max_price=12&in_stock=1&mode=hybrid");
    expect(html).toContain('<aside class="facets" aria-label="Filters">');
    expect(html).toContain("<legend>Category</legend>");
    expect(html).toContain('type="radio" name="category" checked=""');
    expect(html).toContain('type="checkbox" checked=""');
    expect(html).toContain('max="13" aria-valuetext="12 US dollars" value="12"');
    expect(html).toContain(">Clear</button>");
  });

  it("announces loading and renders the completed empty state", () => {
    expect(renderSearch()).toContain('role="status" aria-live="polite"');
    remote.mockReturnValue({ status: "ready", data: lexical });
    expect(renderSearch("mode=hybrid")).toContain("No products match");
    remote.mockReturnValueOnce({ status: "ready", data: hybrid }).mockReturnValueOnce({
      status: "ready",
      data: { lexical, semantic: lexical, hybrid: lexical },
    });
    expect(renderSearch()).toContain("No products match");
  });

  it("exposes a retrieval failure as an alert with a retry action", () => {
    remote.mockReturnValue({ status: "error", message: "Offline" });
    const html = renderSearch();
    expect(html).toContain('role="alert"');
    expect(html).toContain("Offline");
    expect(html).toContain(">Retry</button>");
  });
});

it("distinguishes an empty catalog from a filter no-match", () => {
  const emptyCatalog: SearchResponse = {
    ...lexical,
    facets: { categories: [], price: { min: 0, max: 0 }, in_stock: 0 },
  };
  remote.mockReturnValue({ status: "ready", data: emptyCatalog });
  expect(renderSearch()).toContain("The catalog is empty");
  expect(renderSearch()).toContain('href="#/import">Import a CSV</a>');

  remote.mockReturnValue({ status: "ready", data: lexical });
  const filtered = renderSearch("category=Kitchen&mode=hybrid");
  expect(filtered).toContain("No products match");
  expect(filtered).toContain(">Clear filters</button>");
});

it("offers a recorded rank replay only in comparison mode", () => {
  remote.mockReturnValue({ status: "ready", data: hybrid });
  expect(renderSearch("q=ceremic+mug&mode=hybrid")).not.toContain("Replay a rank change");
  remote
    .mockReturnValueOnce({ status: "ready", data: hybrid })
    .mockReturnValueOnce({ status: "ready", data: rankings });
  const comparison = renderSearch("q=ceremic+mug");
  expect(comparison).toContain("Replay a rank change");
  expect(comparison).toContain("Recorded result on a synthetic catalog");
  expect(comparison).toContain("Lexical rank 4");
});

it("shows the shared no-match state when every compared method is empty", () => {
  remote.mockReturnValueOnce({ status: "ready", data: hybrid }).mockReturnValueOnce({
    status: "ready",
    data: { lexical, semantic: lexical, hybrid: lexical },
  });
  expect(renderSearch()).toContain("No products match");
});

it("shows both retrieval branches with their own empty and populated results", () => {
  remote
    .mockReturnValueOnce({ status: "ready", data: hybrid })
    .mockReturnValueOnce({ status: "ready", data: rankings });
  const html = renderSearch("q=ceremic+mug&mode=compare");
  expect(html).toContain('aria-pressed="true" class="seg active">compare');
  expect(html).toContain('aria-label="Lexical / BM25"');
  expect(html).toContain("No results for this query and these filters.");
  expect(html).toContain('aria-label="Hybrid / BM25 + vectors"');
  expect(html).toContain("Ceramic Mug");
});
