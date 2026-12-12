export interface Item {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly price: number;
  readonly stock: number;
  readonly category: string;
}

export interface Hit {
  readonly item: Item;
  readonly score: number;
}

export interface Facets {
  readonly categories: readonly { readonly name: string; readonly count: number }[];
  readonly price: { readonly min: number; readonly max: number };
  readonly in_stock: number;
}

export type Mode = "hybrid" | "lexical" | "semantic";

export interface SearchResponse {
  readonly query: string;
  readonly mode: Mode;
  readonly total: number;
  readonly hits: readonly Hit[];
  readonly facets: Facets;
}

export interface Rejection {
  readonly line: number;
  readonly reason: string;
}

export interface CatalogSummary {
  readonly source: "demo" | "upload";
  readonly items: number;
  readonly rejections: readonly Rejection[];
}

export interface AskResponse {
  readonly answer: string;
  readonly refused: boolean;
  readonly cited: readonly Item[];
  readonly cited_fields: readonly string[];
  readonly model: string;
}

export interface ImportResponse {
  readonly replaced: boolean;
  readonly indexed: number;
  readonly rejections: readonly Rejection[];
}

export interface Brief {
  readonly id: string;
  readonly title: string;
  readonly description: string;
}

export interface ReportResponse {
  readonly label: string;
  readonly probed: number;
  readonly short_descriptions: readonly Brief[];
  readonly duplicate_titles: readonly (readonly Brief[])[];
  readonly unfindable: readonly Brief[];
}

export interface EvalRow {
  readonly mode: Mode;
  readonly kind: string;
  readonly queries: number;
  readonly ndcg: number;
  readonly recall: number;
}

export interface EvalResponse {
  readonly label: string;
  readonly dataset: string;
  readonly k: number;
  readonly rows: readonly EvalRow[];
}

export interface Filters {
  readonly maxPrice: number | null;
  readonly inStock: boolean;
  readonly category: string | null;
}

export interface TermContribution {
  readonly term: string;
  readonly occurrences: number;
  readonly contribution: number;
}

export interface ExplainResponse {
  readonly item: Item;
  readonly terms: readonly TermContribution[];
  readonly bm25: { readonly score: number; readonly rank: number | null };
  readonly semantic: { readonly cosine: number; readonly rank: number | null };
  readonly hybrid: { readonly score: number; readonly rank: number | null; readonly rrf_k: number };
}
