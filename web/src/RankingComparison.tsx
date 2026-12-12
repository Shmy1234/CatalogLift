import { useCallback, useId, useState, type ReactNode } from "react";
import { api } from "./api";
import { formatPrice, pluralize, stockLabel } from "./format";
import { ExplainPanel } from "./ExplainPanel";
import { RankReplay } from "./RankReplay";
import { ErrorState, Loading } from "./states";
import type { Filters, Hit, Mode, SearchResponse } from "./types";
import { useRemote } from "./useRemote";

export const COMPARE_ROWS = 8;
const METHODS = ["lexical", "semantic", "hybrid"] as const;
const LANES = {
  lexical: { title: "Lexical / BM25", label: "BM25" },
  semantic: { title: "Semantic / hashed n-grams", label: "N-gram" },
  hybrid: { title: "Hybrid / BM25 + vectors", label: "RRF" },
} satisfies Record<Mode, { title: string; label: string }>;
type RankingsByMode = Record<Mode, SearchResponse>;
type SelectHit = (id: string) => void;

function RankRow({
  hit,
  rank,
  selected,
  onSelect,
}: {
  readonly hit: Hit;
  readonly rank: number;
  readonly selected: string | null;
  readonly onSelect: SelectHit;
}) {
  const { item } = hit;
  return (
    <li>
      <button
        type="button"
        className="rank-row"
        aria-pressed={selected === item.id}
        onClick={() => {
          onSelect(item.id);
        }}
      >
        <span className="rank mono" aria-label={`Rank ${rank}`}>
          {String(rank).padStart(2, "0")}
        </span>
        <span className="rank-item">
          <strong>{item.title}</strong>
          <span className="rank-meta muted">
            <span className="mono">{item.id}</span> · {item.category || "uncategorised"} ·{" "}
            {stockLabel(item.stock)}
          </span>
        </span>
        <span className="mono rank-price">{formatPrice(item.price)}</span>
      </button>
    </li>
  );
}

function RankingLane({
  data,
  lane,
  visible,
  selected,
  onSelect,
}: {
  readonly data: SearchResponse;
  readonly lane: Mode;
  readonly visible: boolean;
  readonly selected: string | null;
  readonly onSelect: SelectHit;
}) {
  return (
    <section
      className={`ranking-lane lane-${lane} ${visible ? "" : "lane-hidden-mobile"}`}
      aria-label={LANES[lane].title}
    >
      <div className="lane-heading">
        <h3>{LANES[lane].title}</h3>
        <span className="muted small mono">{pluralize(data.total, "result")}</span>
      </div>
      {data.hits.length === 0 ? (
        <p className="lane-empty muted">No results for this query and these filters.</p>
      ) : (
        <ol className="plain">
          {data.hits.map((hit, index) => (
            <RankRow
              key={hit.item.id}
              hit={hit}
              rank={index + 1}
              selected={selected}
              onSelect={onSelect}
            />
          ))}
        </ol>
      )}
    </section>
  );
}

function RibbonPaths({
  gutter,
  rowCount,
  before,
  after,
  selected,
}: {
  readonly gutter: "left" | "right";
  readonly rowCount: number;
  readonly before: readonly Hit[];
  readonly after: readonly Hit[];
  readonly selected: string | null;
}) {
  const ranks = new Map(after.map(({ item }, index) => [item.id, index]));
  const paths = before.flatMap(({ item }, index) => {
    const end = ranks.get(item.id);
    if (end === undefined) return [];
    const y1 = index + 0.5;
    const y2 = end + 0.5;
    return [{ id: item.id, d: `M0 ${y1} C44 ${y1} 56 ${y2} 100 ${y2}` }];
  });
  const active = paths.find((path) => path.id === selected);
  if (paths.length === 0) return null;
  return (
    <svg
      className={`rank-ribbons ribbon-${gutter}`}
      width="100%"
      height="100%"
      viewBox={`0 0 100 ${rowCount}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {paths.map(({ id, d }) => (
        <path key={id} d={d} vectorEffect="non-scaling-stroke" />
      ))}
      {active && <path className="ribbon-active" d={active.d} vectorEffect="non-scaling-stroke" />}
    </svg>
  );
}

function describeRank(data: SearchResponse, id: string) {
  const index = data.hits.findIndex(({ item }) => item.id === id);
  if (index >= 0) return `Rank ${index + 1}`;
  return data.total > data.hits.length ? "Outside the ranks shown" : "No match";
}

export function describeShift(lexical: SearchResponse, hybrid: SearchResponse, id: string) {
  const left = lexical.hits.findIndex(({ item }) => item.id === id);
  const right = hybrid.hits.findIndex(({ item }) => item.id === id);
  if (left < 0) return "Shown in hybrid only";
  if (right < 0) return "Shown in lexical only";
  const delta = left - right;
  if (delta === 0) return "Same rank";
  return delta > 0 ? `Up ${delta} in hybrid` : `Down ${Math.abs(delta)} in hybrid`;
}

function RankDetails({ data, id }: { readonly data: RankingsByMode; readonly id: string }) {
  return (
    <dl>
      {METHODS.map((mode) => (
        <div key={mode}>
          <dt>{LANES[mode].label}</dt>
          <dd>{describeRank(data[mode], id)}</dd>
        </div>
      ))}
      <div>
        <dt>BM25 to RRF</dt>
        <dd>{describeShift(data.lexical, data.hybrid, id)}</dd>
      </div>
    </dl>
  );
}

function RankSummary({
  data,
  selected,
  query,
  filters,
}: {
  readonly data: RankingsByMode;
  readonly selected: string | null;
  readonly query: string;
  readonly filters: Filters;
}) {
  const item = METHODS.flatMap((mode) => data[mode].hits).find(
    (entry) => entry.item.id === selected,
  )?.item;
  return (
    <div className="rank-summary" aria-live="polite">
      {item ? (
        <>
          <strong>
            {item.title} <span className="mono muted">{item.id}</span>
          </strong>
          <RankDetails data={data} id={item.id} />
          {query.trim() ? (
            <ExplainPanel query={query} id={item.id} filters={filters} />
          ) : (
            <p>Enter a query to explain rankings. Browsing shows catalog order.</p>
          )}
        </>
      ) : (
        <p className="muted">Select a product to compare its rank across all three methods.</p>
      )}
    </div>
  );
}

function LanePicker({
  lane,
  onChange,
}: {
  readonly lane: Mode;
  readonly onChange: (lane: Mode) => void;
}) {
  return (
    <div className="segmented lane-picker" role="group" aria-label="Comparison lane">
      {METHODS.map((method) => (
        <button
          key={method}
          type="button"
          className="seg"
          aria-pressed={lane === method}
          onClick={() => {
            onChange(method);
          }}
        >
          {LANES[method].label}
        </button>
      ))}
    </div>
  );
}

function LaneRibbons({
  data,
  rowCount,
  selected,
}: {
  readonly data: RankingsByMode;
  readonly rowCount: number;
  readonly selected: string | null;
}) {
  return (
    <>
      <RibbonPaths
        gutter="left"
        before={data.lexical.hits}
        after={data.semantic.hits}
        rowCount={rowCount}
        selected={selected}
      />
      <RibbonPaths
        gutter="right"
        before={data.semantic.hits}
        after={data.hybrid.hits}
        rowCount={rowCount}
        selected={selected}
      />
    </>
  );
}

function RankingLanes({
  data,
  lane,
  selected,
  rowCount,
  onSelect,
}: {
  readonly data: RankingsByMode;
  readonly lane: Mode;
  readonly selected: string | null;
  readonly rowCount: number;
  readonly onSelect: SelectHit;
}) {
  return (
    <div className="lanes">
      {METHODS.map((method) => (
        <RankingLane
          key={method}
          lane={method}
          data={data[method]}
          visible={lane === method}
          selected={selected}
          onSelect={onSelect}
        />
      ))}
      <LaneRibbons data={data} rowCount={rowCount} selected={selected} />
    </div>
  );
}

function useRankings(query: string, filters: Filters) {
  const load = useCallback(
    async (signal: AbortSignal): Promise<RankingsByMode> => {
      const options = { limit: COMPARE_ROWS, signal };
      const [lexical, semantic, hybrid] = await Promise.all([
        api.search(query, "lexical", filters, options),
        api.search(query, "semantic", filters, options),
        api.search(query, "hybrid", filters, options),
      ]);
      return { lexical, semantic, hybrid };
    },
    [query, filters],
  );
  return useRemote(load);
}

function longestLane(data: RankingsByMode): number {
  return Math.max(...METHODS.map((method) => data[method].hits.length));
}

function Rankings({
  data,
  query,
  filters,
}: {
  readonly data: RankingsByMode;
  readonly query: string;
  readonly filters: Filters;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [lane, setLane] = useState<Mode>("lexical");
  const onSelect = (id: string) => {
    setSelected((current) => (current === id ? null : id));
  };
  return (
    <>
      <RankSummary data={data} selected={selected} query={query} filters={filters} />
      <LanePicker lane={lane} onChange={setLane} />
      <RankingLanes
        data={data}
        lane={lane}
        selected={selected}
        rowCount={longestLane(data)}
        onSelect={onSelect}
      />
    </>
  );
}

function RankingBody({
  state,
  noMatch,
  query,
  filters,
}: {
  readonly state: ReturnType<typeof useRankings>;
  readonly noMatch: ReactNode;
  readonly query: string;
  readonly filters: Filters;
}) {
  if (state.status === "loading") return <Loading label="Comparing retrieval modes" />;
  if (state.status === "error") return <ErrorState message={state.message} />;
  if (longestLane(state.data) === 0) return noMatch;
  return <Rankings data={state.data} query={query} filters={filters} />;
}

export function RankingComparison({
  query,
  filters,
  noMatch,
}: {
  readonly query: string;
  readonly filters: Filters;
  readonly noMatch?: ReactNode;
}) {
  const headingId = useId();
  const state = useRankings(query, filters);
  const showing = state.status === "ready" ? longestLane(state.data) : null;
  return (
    <section className="ranking" aria-labelledby={headingId}>
      <div className="section-heading">
        <h2 id={headingId}>Ranking comparison</h2>
        {showing !== null && (
          <span className="muted small">
            {showing
              ? `Top ${String(showing)} per method, same query and filters`
              : "No ranked products"}
          </span>
        )}
      </div>
      <RankReplay />
      <RankingBody state={state} noMatch={noMatch ?? null} query={query} filters={filters} />
    </section>
  );
}
