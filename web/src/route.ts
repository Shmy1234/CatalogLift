import type { Filters, Mode } from "./types";

export type View = "search" | "ask" | "import" | "quality";
export const VIEWS: readonly View[] = ["search", "ask", "import", "quality"];
export type SearchMode = Mode | "compare";
export const SEARCH_MODES: readonly SearchMode[] = ["hybrid", "lexical", "semantic", "compare"];

export interface Route {
  readonly view: View;
  readonly params: URLSearchParams;
}

export function parseHash(hash: string): Route {
  const [path = "", query = ""] = hash.replace(/^#\/?/, "").split("?", 2);
  const view = VIEWS.find((candidate) => candidate === path) ?? "search";
  return { view, params: new URLSearchParams(query) };
}

export function buildHash(view: View, entries: Record<string, string | null>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(entries)) {
    if (value !== null && value !== "") params.set(key, value);
  }
  const query = params.toString();
  return `#/${view}${query ? `?${query}` : ""}`;
}

export function readFilters(params: URLSearchParams): Filters {
  const raw = params.get("max_price");
  const price = raw === null || raw === "" ? Number.NaN : Number(raw);
  return {
    maxPrice: Number.isFinite(price) ? price : null,
    inStock: params.get("in_stock") === "1",
    category: params.get("category"),
  };
}

export function readMode(params: URLSearchParams): SearchMode {
  return SEARCH_MODES.find((mode) => mode === params.get("mode")) ?? "compare";
}

export function filterEntries(filters: Filters): Record<string, string | null> {
  return {
    max_price: filters.maxPrice === null ? null : String(filters.maxPrice),
    in_stock: filters.inStock ? "1" : null,
    category: filters.category,
  };
}
