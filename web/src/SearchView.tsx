import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "./api";
import { FacetPanel } from "./Facets";
import { pluralize } from "./format";
import { ProductCard } from "./ProductCard";
import { RankingComparison } from "./RankingComparison";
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
  compare: "One query and filter set across three methods",
};
const PAGE = 24;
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

function QueryForm(props: {
  readonly draft: string;
  readonly setDraft: (value: string) => void;
  readonly onQuery: (q: string) => void;
}) {
  return (
    <form
      className="query-form"
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        props.onQuery(props.draft);
      }}
    >
      <div className="query-field">
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="10.5" cy="10.5" r="6" />
          <path d="m15 15 5 5" />
        </svg>
        <input
          id="q"
          type="search"
          placeholder="e.g. ceramic mug"
          value={props.draft}
          onChange={(event) => {
            props.setDraft(event.target.value);
          }}
        />
      </div>
      <button type="submit" className="primary">
        Search catalog
      </button>
    </form>
  );
}

function SearchBar(props: { readonly query: string; readonly onQuery: (q: string) => void }) {
  const { draft, setDraft } = useSearchDraft(props.query, props.onQuery);
  return (
    <div className="searchbar">
      <label htmlFor="q">Search products</label>
      <QueryForm draft={draft} setDraft={setDraft} onQuery={props.onQuery} />
      <div className="chips" aria-label="Example searches">
        <span className="muted small examples-label">Try a query</span>
        {EXAMPLES.map((example) => (
          <button
            key={example}
            type="button"
            className="chip"
            aria-pressed={props.query === example}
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

function hasActiveFilters(filters: Filters): boolean {
  return filters.category !== null || filters.maxPrice !== null || filters.inStock;
}

function isEmptyCatalog(catalog: ReturnType<typeof useRemote<SearchResponse>>): boolean {
  return (
    catalog.status === "ready" &&
    catalog.data.total === 0 &&
    catalog.data.facets.categories.length === 0
  );
}

function NoMatch({
  filters,
  onClearFilters,
}: {
  readonly filters: Filters;
  readonly onClearFilters: () => void;
}) {
  return (
    <EmptyState title="No products match">
      {hasActiveFilters(filters) ? (
        <>
          <p className="muted">
            No items pass the active hard filters. Clear filters or relax a constraint.
          </p>
          <button type="button" onClick={onClearFilters}>
            Clear filters
          </button>
        </>
      ) : (
        <p className="muted">Try another query or one of the example searches.</p>
      )}
    </EmptyState>
  );
}

function Results({
  query,
  hits,
  total,
  mode,
  filters,
  onClearFilters,
}: {
  readonly query: string;
  readonly hits: readonly Hit[];
  readonly total: number;
  readonly mode: Mode;
  readonly filters: Filters;
  readonly onClearFilters: () => void;
}) {
  if (hits.length === 0) return <NoMatch filters={filters} onClearFilters={onClearFilters} />;
  return (
    <>
      <div className="section-heading">
        <h2>Products</h2>
        <p className="muted small" aria-live="polite">
          {pluralize(total, "result")} / {mode} / showing {hits.length}
        </p>
      </div>
      <div className="grid">
        {hits.map((hit) => (
          <ProductCard
            key={hit.item.id}
            hit={hit}
            showScore={mode !== "hybrid" || total < PAGE}
            explain={{ query, filters }}
          />
        ))}
      </div>
    </>
  );
}

function SearchResults(props: {
  readonly catalog: ReturnType<typeof useRemote<SearchResponse>>;
  readonly query: string;
  readonly mode: SearchMode;
  readonly filters: Filters;
  readonly onClearFilters: () => void;
}) {
  const { catalog, query, mode, filters, onClearFilters } = props;
  if (isEmptyCatalog(catalog))
    return (
      <EmptyState title="The catalog is empty">
        <a className="link" href={buildHash("import", {})}>
          Import a CSV
        </a>
      </EmptyState>
    );
  if (mode === "compare")
    return (
      <RankingComparison
        query={query}
        filters={filters}
        noMatch={<NoMatch filters={filters} onClearFilters={onClearFilters} />}
      />
    );
  return <SingleResults {...props} mode={mode} />;
}

function SingleResults({
  query,
  mode,
  filters,
  onClearFilters,
}: {
  readonly query: string;
  readonly mode: Mode;
  readonly filters: Filters;
  readonly onClearFilters: () => void;
}) {
  const load = useCallback(
    (signal: AbortSignal) => api.search(query, mode, filters, { limit: PAGE, signal }),
    [query, mode, filters],
  );
  const state = useRemote(load);
  if (state.status === "loading") return <Loading label="Searching the catalog" />;
  if (state.status === "error")
    return (
      <ErrorState
        message={state.message}
        hint="Check that the local demo server is running, then retry."
      />
    );
  return (
    <Results
      query={query}
      hits={state.data.hits}
      total={state.data.total}
      mode={mode}
      filters={filters}
      onClearFilters={onClearFilters}
    />
  );
}

function SearchToolbar(props: {
  readonly query: string;
  readonly mode: SearchMode;
  readonly filters: Filters;
}) {
  return (
    <div className="toolbar">
      <span className="toolbar-label">Retrieval mode</span>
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
  const catalog = useRemote(loadCatalogFacets);
  const onQuery = useCallback(
    (next: string) => {
      navigate(next, mode, filters);
    },
    [mode, filters],
  );
  const onFilters = (next: Filters) => {
    navigate(query, mode, next);
  };
  return (
    <div className="layout">
      <section className="search-controls" aria-label="Product search">
        <SearchBar query={query} onQuery={onQuery} />
        <SearchToolbar query={query} mode={mode} filters={filters} />
      </section>
      <FacetPanel
        facets={catalog.status === "ready" ? catalog.data.facets : null}
        filters={filters}
        onChange={onFilters}
      />
      <section className="main" aria-label="Search results">
        <SearchResults
          catalog={catalog}
          query={query}
          mode={mode}
          filters={filters}
          onClearFilters={() => {
            onFilters(NO_FILTERS);
          }}
        />
      </section>
    </div>
  );
}
