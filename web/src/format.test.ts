import { describe, expect, it } from "vitest";
import { formatMetric, formatPrice, pluralize, stockLabel } from "./format";
import { filterParams, searchUrl } from "./api";

describe("format", () => {
  it("formats prices with units", () => {
    expect(formatPrice(1234.5)).toBe("$1,234.50");
  });

  it("labels stock without relying on color", () => {
    expect(stockLabel(0)).toBe("Out of stock");
    expect(stockLabel(8)).toBe("In stock (8)");
  });

  it("formats metrics to four decimals to match saved evaluation output", () => {
    expect(formatMetric(0.9177)).toBe("0.9177");
    expect(formatMetric(1)).toBe("1.0000");
  });

  it("pluralizes", () => {
    expect(pluralize(1, "result")).toBe("1 result");
    expect(pluralize(1200, "result")).toBe("1,200 results");
  });
});

describe("search url", () => {
  const filters = { maxPrice: 40, inStock: true, category: "kitchen" };

  it("encodes filters", () => {
    expect(filterParams(filters)).toEqual({ max_price: "40", in_stock: "1", category: "kitchen" });
    const url = searchUrl("ceramic mug", "hybrid", filters, 24);
    expect(url).toContain("q=ceramic+mug");
    expect(url).toContain("category=kitchen");
  });

  it("omits unset filters", () => {
    const empty = { maxPrice: null, inStock: false, category: null };
    expect(filterParams(empty)).toEqual({});
  });
});
