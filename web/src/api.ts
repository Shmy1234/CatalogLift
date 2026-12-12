import type {
  AskResponse,
  CatalogSummary,
  EvalResponse,
  ExplainResponse,
  Filters,
  ImportResponse,
  Mode,
  ReportResponse,
  SearchResponse,
} from "./types";

export class ApiError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

async function call<T>(path: string, init?: RequestInit, signal?: AbortSignal): Promise<T> {
  const response = await fetch(path, { ...init, ...(signal ? { signal } : {}) });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = isRecord(body) && typeof body["error"] === "string" ? body["error"] : null;
    throw new ApiError(message ?? `Request failed with status ${String(response.status)}`);
  }
  return body as T;
}

function post<T>(path: string, payload: unknown): Promise<T> {
  const headers = { "Content-Type": "application/json" };
  return call<T>(path, { method: "POST", headers, body: JSON.stringify(payload) });
}

export function filterParams(filters: Filters): Record<string, string> {
  const params: Record<string, string> = {};
  if (filters.maxPrice !== null) params["max_price"] = String(filters.maxPrice);
  if (filters.inStock) params["in_stock"] = "1";
  if (filters.category !== null) params["category"] = filters.category;
  return params;
}

export function searchUrl(query: string, mode: Mode, filters: Filters, limit: number): string {
  const params = new URLSearchParams({ q: query, mode, limit: String(limit) });
  for (const [key, value] of Object.entries(filterParams(filters))) params.set(key, value);
  return `/api/search?${params.toString()}`;
}

export function explainUrl(query: string, id: string, filters: Filters): string {
  const params = new URLSearchParams({ q: query, id });
  for (const [key, value] of Object.entries(filterParams(filters))) params.set(key, value);
  return `/api/explain?${params.toString()}`;
}

export const api = {
  explain: (query: string, id: string, filters: Filters, signal?: AbortSignal) =>
    call<ExplainResponse>(explainUrl(query, id, filters), undefined, signal),
  catalog: (signal?: AbortSignal) => call<CatalogSummary>("/api/catalog", undefined, signal),
  search: (
    query: string,
    mode: Mode,
    filters: Filters,
    options: { readonly limit: number; readonly signal?: AbortSignal },
  ) =>
    call<SearchResponse>(searchUrl(query, mode, filters, options.limit), undefined, options.signal),
  ask: (question: string, filters: Filters) =>
    post<AskResponse>("/api/ask", {
      question,
      ...filterParams(filters),
      in_stock: filters.inStock,
    }),
  importCsv: (csv: string, mapping: Record<string, string>) =>
    post<ImportResponse>("/api/import", { csv, mapping }),
  reset: () => post<CatalogSummary>("/api/reset", {}),
  report: (signal?: AbortSignal) => call<ReportResponse>("/api/report", undefined, signal),
  evaluation: (signal?: AbortSignal) => call<EvalResponse>("/api/eval", undefined, signal),
};
