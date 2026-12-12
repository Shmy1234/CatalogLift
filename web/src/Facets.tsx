import { useRef, useSyncExternalStore } from "react";
import { pluralize } from "./format";
import type { Facets as FacetData, Filters } from "./types";

interface Props {
  readonly facets: FacetData | null;
  readonly filters: Filters;
  readonly onChange: (filters: Filters) => void;
}

function CategoryFacet({ facets, filters, onChange }: Props & { readonly facets: FacetData }) {
  return (
    <fieldset>
      <legend>Category</legend>
      <p className="muted small">Counts across the catalog</p>
      <label className="option">
        <input
          type="radio"
          name="category"
          checked={filters.category === null}
          onChange={() => {
            onChange({ ...filters, category: null });
          }}
        />
        <span>All categories</span>
      </label>
      {facets.categories.map((entry) => (
        <label className="option" key={entry.name}>
          <input
            type="radio"
            name="category"
            checked={filters.category === entry.name}
            onChange={() => {
              onChange({ ...filters, category: entry.name });
            }}
          />
          <span>{entry.name || "uncategorised"}</span>
          <span className="count mono" aria-hidden="true">
            {entry.count}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

function PriceFacet({ facets, filters, onChange }: Props & { readonly facets: FacetData }) {
  const ceiling = Math.max(Math.ceil(facets.price.max), filters.maxPrice ?? 0) + 1;
  const value = filters.maxPrice ?? ceiling;
  return (
    <fieldset>
      <legend>Maximum price</legend>
      <input
        type="range"
        aria-label="Maximum price in US dollars"
        min={0}
        max={ceiling}
        value={value}
        aria-valuetext={filters.maxPrice === null ? "Any price" : `${value} US dollars`}
        onChange={(event) => {
          const next = Number(event.target.value);
          onChange({ ...filters, maxPrice: next >= ceiling ? null : next });
        }}
      />
      <p className="mono muted">{filters.maxPrice === null ? "Any price" : `Up to $${value}`}</p>
    </fieldset>
  );
}

function AvailabilityFacet({ facets, filters, onChange }: Props & { readonly facets: FacetData }) {
  return (
    <fieldset>
      <legend>Availability</legend>
      <label className="option">
        <input
          type="checkbox"
          checked={filters.inStock}
          onChange={(event) => {
            onChange({ ...filters, inStock: event.target.checked });
          }}
        />
        <span>In stock only</span>
        <span className="count mono" aria-hidden="true">
          {pluralize(facets.in_stock, "item")}
        </span>
      </label>
    </fieldset>
  );
}

function FacetControls(props: Props) {
  const { facets, onChange } = props;
  if (facets === null) return <p className="muted small">Filters appear when search finishes.</p>;
  return (
    <>
      <CategoryFacet {...props} facets={facets} />
      <PriceFacet {...props} facets={facets} />
      <AvailabilityFacet {...props} facets={facets} />
      <button
        type="button"
        className="chip clear-filters"
        onClick={() => {
          onChange({ maxPrice: null, inStock: false, category: null });
        }}
      >
        Clear
      </button>
    </>
  );
}

const COMPACT = "(max-width: 1024px)";

function isCompact() {
  return window.matchMedia(COMPACT).matches;
}

function watchWidth(onChange: () => void) {
  const query = window.matchMedia(COMPACT);
  query.addEventListener("change", onChange);
  return () => {
    query.removeEventListener("change", onChange);
  };
}

function FilterSheet(props: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { filters } = props;
  const count =
    Number(filters.category !== null) + Number(filters.maxPrice !== null) + Number(filters.inStock);
  return (
    <div className="mobile-filters">
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          dialog.current?.showModal();
        }}
      >
        Filters{count > 0 ? ` (${count})` : ""}
      </button>
      <dialog ref={dialog} className="filter-sheet" aria-labelledby="filter-sheet-heading">
        <div className="sheet-heading">
          <h2 id="filter-sheet-heading">Hard filters</h2>
          <button
            type="button"
            onClick={() => {
              dialog.current?.close();
            }}
          >
            Close filters
          </button>
        </div>
        <div className="facet-controls">
          <FacetControls {...props} />
        </div>
      </dialog>
    </div>
  );
}

export function FacetPanel(props: Props) {
  const compact = useSyncExternalStore(watchWidth, isCompact, () => false);
  if (compact) return <FilterSheet {...props} />;
  return (
    <aside className="facets" aria-label="Filters">
      <h2>Hard filters</h2>
      <div className="facet-controls">
        <FacetControls {...props} />
      </div>
    </aside>
  );
}
