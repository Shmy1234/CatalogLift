import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "./api";
import { FacetPanel } from "./Facets";
import { pluralize } from "./format";
import { CompactHit, ProductCard } from "./ProductCard";
import {
  buildHash,
  filterEntries,
  readFilters,
  readMode,
  SEARCH_MODES,
  type SearchMode,
} from "./route";
import { EmptyState, ErrorState, Loading } from "./states";
import type { Filters, Hit, Mode, SearchResponse } from "./types";
import { useRemote } from "./useRemote";

const EXAMPLES = [
  "ceramic mug",
  "ceremic mug",
  "waterprof jaket",
  "ergonomic chair",
  "cedar bench",
];
const MODE_HELP: Record<SearchMode, string> = {
  hybrid: "BM25 + character n-grams, fused with reciprocal rank",
  lexical: "BM25 keyword matching",
  semantic: "Hashed character n-grams; no learned language model",
  compare: "The same query and hard filters, two retrieval strategies",
};
const PAGE = 24;
const COMPARE_ROWS = 8;
const DEBOUNCE_MS = 250;
const NO_FILTERS: Filters = { maxPrice: null, inStock: false, category: null };

function loadCatalogFacets(signal: AbortSignal) {
  return api.search("", "hybrid", NO_FILTERS, { limit: 1, signal });
}

function navigate(query: string, mode: SearchMode, filters: Filters): void {
  window.location.hash = buildHash("search", { q: query, mode, ...filterEntries(filters) });
}

function ModeControl(props: {
  readonly mode: SearchMode;
  readonly onChange: (m: SearchMode) => void;
}) {
  return (
    <div className="segmented" role="group" aria-label="Retrieval mode">
      {SEARCH_MODES.map((candidate) => (
        <button
          key={candidate}
          type="button"
          aria-pressed={props.mode === candidate}
          className={props.mode === candidate ? "seg active" : "seg"}
          onClick={() => {
            props.onChange(candidate);
          }}
        >
          {candidate}
        </button>
      ))}
    </div>
  );
}

function useSearchDraft(query: string, onQuery: (q: string) => void) {
  const [edit, setEdit] = useState({ query, value: query });
  const draft = edit.query === query ? edit.value : query;
  useEffect(() => {
    if (draft === query) return;
    const timer = window.setTimeout(() => {
      onQuery(draft);
    }, DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [draft, query, onQuery]);
  return {
    draft,
    setDraft: (value: string) => {
      setEdit({ query, value });
    },
  };
}

function SearchBar(props: { readonly query: string; readonly onQuery: (q: string) => void }) {
  const { draft, setDraft } = useSearchDraft(props.query, props.onQuery);
  return (
    <div className="searchbar">
      <label htmlFor="q" className="sr-only">
        Search products
      </label>
      <input
        id="q"
        type="search"
        placeholder="Search the catalog, typos welcome"
        value={draft}
        onChange={(event) => {
          setDraft(event.target.value);
        }}
      />
      <div className="chips" aria-label="Example searches">
        <span className="muted small examples-label">Try a query</span>
        {EXAMPLES.map((example) => (
          <button
            key={example}
            type="button"
            className="chip"
            onClick={() => {
              props.onQuery(example);
            }}
          >
            {example}
          </button>
        ))}
      </div>
    </div>
  );
}

function Results({
  hits,
  total,
  mode,
}: {
  readonly hits: readonly Hit[];
  readonly total: number;
  readonly mode: Mode;
}) {
  if (hits.length === 0)
    return (
      <EmptyState title="No products match">
        <p className="muted">Clear the filters or try one of the example searches.</p>
      </EmptyState>
    );
  return (
    <>
      <p className="muted small" aria-live="polite">
        {pluralize(total, "result")} / {mode} / showing {hits.length}
      </p>
      <div className="grid">
        {hits.map((hit) => (
          <ProductCard key={hit.item.id} hit={hit} showScore={mode !== "hybrid" || total < PAGE} />
        ))}
      </div>
    </>
  );
}

function CompareColumn({ title, hits }: { readonly title: string; readonly hits: readonly Hit[] }) {
  return (
    <section className="panel" aria-label={title}>
      <h3>{title}</h3>
      {hits.length === 0 ? (
        <p className="muted">No results for this query and these filters.</p>
      ) : (
        <ol className="plain">
          {hits.slice(0, COMPARE_ROWS).map((hit, index) => (
            <CompactHit key={hit.item.id} hit={hit} rank={index + 1} />
          ))}
        </ol>
      )}
    </section>
  );
}

function CompareView(props: {
  readonly query: string;
  readonly filters: Filters;
  readonly hybrid: SearchResponse;
}) {
  const { query, filters, hybrid } = props;
  const load = useCallback(
    (signal: AbortSignal) => api.search(query, "lexical", filters, { limit: COMPARE_ROWS, signal }),
    [query, filters],
  );
  const state = useRemote(load);
  if (state.status === "loading") return <Loading label="Comparing retrieval modes" />;
  if (state.status === "error") return <ErrorState message={state.message} />;
  return (
    <div className="compare">
      <CompareColumn title="Lexical / BM25" hits={state.data.hits} />
      <CompareColumn title="Hybrid / BM25 + vectors" hits={hybrid.hits} />
    </div>
  );
}

function SearchResults(props: {
  readonly state: ReturnType<typeof useRemote<SearchResponse>>;
  readonly query: string;
  readonly mode: SearchMode;
  readonly filters: Filters;
}) {
  const { state, query, mode, filters } = props;
  if (state.status === "loading") return <Loading label="Searching the catalog" />;
  if (state.status === "error")
    return (
      <ErrorState
        message={state.message}
        hint="Check that the local demo server is running, then retry."
      />
    );
  if (mode === "compare")
    return <CompareView query={query} filters={filters} hybrid={state.data} />;
  return <Results hits={state.data.hits} total={state.data.total} mode={mode} />;
}

function SearchToolbar(props: {
  readonly query: string;
  readonly mode: SearchMode;
  readonly filters: Filters;
}) {
  return (
    <div className="toolbar">
      <ModeControl
        mode={props.mode}
        onChange={(next) => {
          navigate(props.query, next, props.filters);
        }}
      />
      <span className="muted small">{MODE_HELP[props.mode]}</span>
    </div>
  );
}

export function SearchView({ params }: { readonly params: URLSearchParams }) {
  const query = params.get("q") ?? "";
  const mode = readMode(params);
  const filters = useMemo(() => readFilters(params), [params]);
  const load = useCallback(
    (signal: AbortSignal) =>
      api.search(query, mode === "compare" ? "hybrid" : mode, filters, {
        limit: mode === "compare" ? COMPARE_ROWS : PAGE,
        signal,
      }),
    [query, mode, filters],
  );
  const state = useRemote(load);
  const catalog = useRemote(loadCatalogFacets);
  const onQuery = useCallback(
    (next: string) => {
      navigate(next, mode, filters);
    },
    [mode, filters],
  );
  return (
    <div className="layout">
      <section className="search-controls" aria-label="Product search">
        <SearchBar query={query} onQuery={onQuery} />
        <SearchToolbar query={query} mode={mode} filters={filters} />
      </section>
      <FacetPanel
        facets={catalog.status === "ready" ? catalog.data.facets : null}
        filters={filters}
        onChange={(next) => {
          navigate(query, mode, next);
        }}
      />
      <section className="main" aria-label="Search results">
        <SearchResults state={state} query={query} mode={mode} filters={filters} />
      </section>
    </div>
  );
}
