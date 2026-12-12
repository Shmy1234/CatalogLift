import { describe, expect, it } from "vitest";
import { buildHash, parseHash, readFilters, readMode } from "./route";

describe("route", () => {
  it("round-trips view and filters through the hash", () => {
    const hash = buildHash("search", { q: "ceramic mug", max_price: "40", in_stock: "1" });
    const route = parseHash(hash);
    expect(route.view).toBe("search");
    expect(route.params.get("q")).toBe("ceramic mug");
    expect(readFilters(route.params)).toEqual({ maxPrice: 40, inStock: true, category: null });
  });

  it("falls back to search for unknown views and compare for unknown modes", () => {
    const route = parseHash("#/nowhere?mode=magic");
    expect(route.view).toBe("search");
    expect(readMode(route.params)).toBe("compare");
  });

  it("drops empty entries", () => {
    expect(buildHash("ask", { q: "", category: null })).toBe("#/ask");
  });
});
