import { useCallback, useId, useState } from "react";
import { api } from "./api";
import { formatPrice, pluralize, stockLabel } from "./format";
import { RankReplay } from "./RankReplay";
import { ErrorState, Loading } from "./states";
import type { Filters, Hit, SearchResponse } from "./types";
import { useRemote } from "./useRemote";

export const COMPARE_ROWS = 8;
const LANES = ["Lexical / BM25", "Hybrid / BM25 + vectors"] as const;
const METHODS = ["Lexical", "Hybrid"] as const;
type Lane = (typeof METHODS)[number];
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
  readonly lane: 0 | 1;
  readonly visible: boolean;
  readonly selected: string | null;
  readonly onSelect: SelectHit;
}) {
  return (
    <section
      className={`ranking-lane lane-${lane} ${visible ? "" : "lane-hidden-mobile"}`}
      aria-label={LANES[lane]}
    >
      <div className="lane-heading">
        <h3>{LANES[lane]}</h3>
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
  lexical,
  hybrid,
  selected,
}: {
  readonly lexical: readonly Hit[];
  readonly hybrid: readonly Hit[];
  readonly selected: string | null;
}) {
  const ranks = new Map(hybrid.map(({ item }, index) => [item.id, index]));
  const paths = lexical.flatMap(({ item }, index) => {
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
      className="rank-ribbons"
      width="100%"
      height="100%"
      viewBox={`0 0 100 ${Math.max(lexical.length, hybrid.length)}`}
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

function RankSummary({
  lexical,
  hybrid,
  selected,
}: {
  readonly lexical: SearchResponse;
  readonly hybrid: SearchResponse;
  readonly selected: string | null;
}) {
  const item = [...lexical.hits, ...hybrid.hits].find((entry) => entry.item.id === selected)?.item;
  return (
    <div className="rank-summary" aria-live="polite">
      {item ? (
        <>
          <strong>
            {item.title} <span className="mono muted">{item.id}</span>
          </strong>
          <dl>
            <div>
              <dt>Lexical</dt>
              <dd>{describeRank(lexical, item.id)}</dd>
            </div>
            <div>
              <dt>Hybrid</dt>
              <dd>{describeRank(hybrid, item.id)}</dd>
            </div>
            <div>
              <dt>Change</dt>
              <dd>{describeShift(lexical, hybrid, item.id)}</dd>
            </div>
          </dl>
        </>
      ) : (
        <p className="muted">Select a product to compare its rank across both methods.</p>
      )}
    </div>
  );
}

function LanePicker({
  lane,
  onChange,
}: {
  readonly lane: Lane;
  readonly onChange: (lane: Lane) => void;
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
          {method}
        </button>
      ))}
    </div>
  );
}

function RankingLanes({
  lexical,
  hybrid,
  lane,
  selected,
  onSelect,
}: {
  readonly lexical: SearchResponse;
  readonly hybrid: SearchResponse;
  readonly lane: Lane;
  readonly selected: string | null;
  readonly onSelect: SelectHit;
}) {
  return (
    <div className="lanes">
      <RankingLane
        lane={0}
        data={lexical}
        visible={lane === "Lexical"}
        selected={selected}
        onSelect={onSelect}
      />
      <RibbonPaths lexical={lexical.hits} hybrid={hybrid.hits} selected={selected} />
      <RankingLane
        lane={1}
        data={hybrid}
        visible={lane === "Hybrid"}
        selected={selected}
        onSelect={onSelect}
      />
    </div>
  );
}

function Rankings({
  lexical,
  hybrid,
}: {
  readonly lexical: SearchResponse;
  readonly hybrid: SearchResponse;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [lane, setLane] = useState<Lane>("Lexical");
  const headingId = useId();
  const showing = Math.max(lexical.hits.length, hybrid.hits.length);
  const onSelect = (id: string) => {
    setSelected((current) => (current === id ? null : id));
  };
  return (
    <section className="ranking" aria-labelledby={headingId}>
      <div className="section-heading">
        <h2 id={headingId}>Ranking comparison</h2>
        <span className="muted small">
          {showing ? `Up to ${showing} ranked products per lane` : "No ranked products"}
        </span>
      </div>
      <RankReplay />
      <RankSummary lexical={lexical} hybrid={hybrid} selected={selected} />
      <LanePicker lane={lane} onChange={setLane} />
      <RankingLanes
        lexical={lexical}
        hybrid={hybrid}
        lane={lane}
        selected={selected}
        onSelect={onSelect}
      />
    </section>
  );
}

export function RankingComparison({
  query,
  filters,
  hybrid,
}: {
  readonly query: string;
  readonly filters: Filters;
  readonly hybrid: SearchResponse;
}) {
  const load = useCallback(
    (signal: AbortSignal) => api.search(query, "lexical", filters, { limit: COMPARE_ROWS, signal }),
    [query, filters],
  );
  const state = useRemote(load);
  if (state.status === "loading") return <Loading label="Comparing retrieval modes" />;
  if (state.status === "error") return <ErrorState message={state.message} />;
  return <Rankings lexical={state.data} hybrid={hybrid} />;
}
